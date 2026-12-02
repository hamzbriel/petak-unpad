<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBookingRequest;
use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\Facility;
use App\Models\OccupancyBlock;
use App\Models\User;
use App\Notifications\BookingStatusNotification;
use App\Services\BookingRules;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class BookingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:PENDING,APPROVED,REJECTED,CANCELLED,COMPLETED'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        /** @var User $user */
        $user = $request->user();
        $bookings = Booking::query()
            ->with(['facility:id,name', 'document:id,original_filename,size_bytes'])
            ->where('user_id', $user->id)
            ->when(isset($validated['status']), fn ($query) => $query->where('status', $validated['status']))
            ->orderByDesc('created_at')
            ->paginate((int) ($validated['per_page'] ?? 20));

        return response()->json([
            'data' => $bookings->getCollection()
                ->map(fn (Booking $booking): array => $this->bookingSummary($booking))
                ->all(),
            'meta' => [
                'current_page' => $bookings->currentPage(),
                'per_page' => $bookings->perPage(),
                'total' => $bookings->total(),
            ],
        ]);
    }

    public function store(StoreBookingRequest $request, BookingRules $bookingRules): JsonResponse
    {
        $idempotencyKey = $request->header('Idempotency-Key');
        $keyValidation = Validator::make(
            ['idempotency_key' => $idempotencyKey],
            ['idempotency_key' => ['required', 'string', 'min:8', 'max:128', 'regex:/^[A-Za-z0-9._:-]+$/']]
        );

        if ($keyValidation->fails()) {
            throw ValidationException::withMessages([
                'Idempotency-Key' => $keyValidation->errors()->first('idempotency_key'),
            ]);
        }

        $data = $request->validated();
        $document = $data['document'];
        $documentPath = $document->getRealPath();

        if (! is_string($documentPath)) {
            throw new \RuntimeException('Dokumen sementara tidak dapat dibaca.');
        }

        $signature = file_get_contents($documentPath, false, null, 0, 5);

        if ($signature !== '%PDF-') {
            throw ValidationException::withMessages([
                'document' => ['Dokumen harus berupa berkas PDF yang valid.'],
            ]);
        }

        $documentHash = hash_file('sha256', $documentPath);

        if (! is_string($documentHash)) {
            throw new \RuntimeException('Dokumen tidak dapat diverifikasi.');
        }

        $fingerprintPayload = [
            'facility_id' => $data['facility_id'],
            'title' => $data['title'],
            'organizer' => $data['organizer'],
            'pic_name' => $data['pic_name'],
            'pic_campus_id' => $data['pic_campus_id'],
            'participants' => (int) $data['participants'],
            'description' => $data['description'] ?? null,
            'starts_at' => CarbonImmutable::parse($data['starts_at'])->utc()->toISOString(),
            'ends_at' => CarbonImmutable::parse($data['ends_at'])->utc()->toISOString(),
            'document_sha256' => $documentHash,
        ];
        $requestFingerprint = hash('sha256', json_encode($fingerprintPayload, JSON_THROW_ON_ERROR));

        /** @var User $user */
        $user = $request->user();
        $existing = $this->existingIdempotentBooking($user, $idempotencyKey);

        if ($existing) {
            return $this->idempotentResponse($existing, $requestFingerprint);
        }

        $facility = Facility::query()->findOrFail($data['facility_id']);
        $startsAt = CarbonImmutable::parse($data['starts_at'])->utc();
        $endsAt = CarbonImmutable::parse($data['ends_at'])->utc();
        $bookingRules->validate($facility, (int) $data['participants'], $startsAt, $endsAt);

        $hasConflict = OccupancyBlock::query()
            ->where('facility_id', $facility->id)
            ->where('active', true)
            ->where('starts_at', '<', $endsAt)
            ->where('ends_at', '>', $startsAt)
            ->exists();

        if ($hasConflict) {
            return response()->json([
                'error' => [
                    'code' => 'BOOKING_CONFLICT',
                    'message' => 'Jadwal tidak tersedia.',
                    'details' => [],
                ],
            ], 409);
        }

        $storageDisk = config('petak.booking_document_disk', 'local');
        $storedPath = Storage::disk($storageDisk)->putFileAs(
            'booking-documents',
            $document,
            Str::uuid().'.pdf'
        );

        if (! is_string($storedPath)) {
            throw new \RuntimeException('Dokumen gagal disimpan ke penyimpanan privat.');
        }

        $replayed = false;

        try {
            $booking = DB::transaction(function () use (
                $data,
                $document,
                $documentHash,
                $facility,
                $idempotencyKey,
                $requestFingerprint,
                $startsAt,
                $endsAt,
                $storageDisk,
                $storedPath,
                $user,
                &$replayed
            ): Booking {
                $existing = $this->existingIdempotentBooking($user, $idempotencyKey);

                if ($existing) {
                    $replayed = true;

                    return $existing;
                }

                $bookingDocument = BookingDocument::query()->create([
                    'uploaded_by' => $user->id,
                    'storage_disk' => $storageDisk,
                    'storage_path' => $storedPath,
                    'original_filename' => $this->safeOriginalFilename($document->getClientOriginalName()),
                    'mime' => 'application/pdf',
                    'size_bytes' => $document->getSize(),
                    'sha256' => $documentHash,
                ]);

                $booking = Booking::query()->create([
                    'ticket_number' => 'PTK-'.now('UTC')->format('Ymd').'-'.Str::upper(Str::random(8)),
                    'user_id' => $user->id,
                    'facility_id' => $facility->id,
                    'title' => $data['title'],
                    'organizer' => $data['organizer'],
                    'pic_name' => $data['pic_name'],
                    'pic_campus_id' => $data['pic_campus_id'],
                    'participants' => (int) $data['participants'],
                    'description' => $data['description'] ?? null,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'status' => Booking::STATUS_PENDING,
                    'document_id' => $bookingDocument->id,
                    'idempotency_key' => $idempotencyKey,
                    'request_fingerprint' => $requestFingerprint,
                    'submitted_at' => now('UTC'),
                ]);

                $booking->statusEvents()->create([
                    'from_status' => null,
                    'to_status' => Booking::STATUS_PENDING,
                    'actor_user_id' => $user->id,
                    'created_at' => now('UTC'),
                ]);

                $booking->setRelation('facility', $facility);
                $user->notify(new BookingStatusNotification(
                    $booking,
                    "{$booking->title} menunggu verifikasi Tim Sarpras.",
                ));

                return $booking->load(['facility:id,name', 'document:id,original_filename,size_bytes', 'statusEvents']);
            });
        } catch (QueryException $exception) {
            $this->deleteStoredDocument($storageDisk, $storedPath);
            $existing = $this->existingIdempotentBooking($user, $idempotencyKey);

            if ($existing && $this->isIdempotencyViolation($exception)) {
                return $this->idempotentResponse($existing, $requestFingerprint);
            }

            throw $exception;
        } catch (Throwable $exception) {
            $this->deleteStoredDocument($storageDisk, $storedPath);

            throw $exception;
        }

        if ($replayed) {
            $this->deleteStoredDocument($storageDisk, $storedPath);

            return $this->idempotentResponse($booking, $requestFingerprint);
        }

        return response()->json([
            'data' => $this->bookingDetails($booking),
        ], 201);
    }

    public function show(Request $request, string $booking): JsonResponse
    {
        $bookingModel = $this->ownedBooking($request, $booking)
            ->with(['facility:id,name', 'document:id,original_filename,size_bytes', 'statusEvents'])
            ->firstOrFail();

        return response()->json([
            'data' => $this->bookingDetails($bookingModel),
        ]);
    }

    public function document(Request $request, string $booking): StreamedResponse
    {
        $bookingModel = $this->ownedBooking($request, $booking)
            ->with('document')
            ->firstOrFail();
        $document = $bookingModel->document;

        if (! $document || ! in_array($document->storage_disk, ['local', 's3'], true)) {
            abort(404);
        }

        $disk = Storage::disk($document->storage_disk);

        if (! $disk->exists($document->storage_path)) {
            abort(404);
        }

        return $disk->download($document->storage_path, $document->original_filename, [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function documentPreview(Request $request, string $booking): StreamedResponse
    {
        $bookingModel = $this->ownedBooking($request, $booking)->with('document')->firstOrFail();
        $document = $bookingModel->document;

        if (! $document || ! in_array($document->storage_disk, ['local', 's3'], true)) {
            abort(404);
        }

        $stream = Storage::disk($document->storage_disk)->readStream($document->storage_path);
        if (! is_resource($stream)) {
            abort(404);
        }

        $filename = $document->original_filename;
        $fallback = Str::ascii($filename);
        $disposition = HeaderUtils::makeDisposition(
            HeaderUtils::DISPOSITION_INLINE,
            $filename,
            $fallback !== '' ? $fallback : 'document.pdf'
        );

        return response()->stream(static function () use ($stream): void {
            fpassthru($stream);
            fclose($stream);
        }, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => $disposition,
            'Cache-Control' => 'private, no-store, max-age=0',
            'Pragma' => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function ownedBooking(Request $request, string $booking)
    {
        return Booking::query()
            ->where('user_id', $request->user()->id)
            ->whereKey($booking);
    }

    private function existingIdempotentBooking(User $user, string $key): ?Booking
    {
        return Booking::query()
            ->where('user_id', $user->id)
            ->where('idempotency_key', $key)
            ->with(['facility:id,name', 'document:id,original_filename,size_bytes', 'statusEvents'])
            ->first();
    }

    private function idempotentResponse(Booking $booking, string $fingerprint): JsonResponse
    {
        if (! hash_equals((string) $booking->request_fingerprint, $fingerprint)) {
            return response()->json([
                'error' => [
                    'code' => 'IDEMPOTENCY_MISMATCH',
                    'message' => 'Kunci idempotensi telah digunakan untuk data pengajuan yang berbeda.',
                    'details' => [],
                ],
            ], 409);
        }

        return response()->json([
            'data' => $this->bookingDetails($booking),
        ]);
    }

    private function isIdempotencyViolation(QueryException $exception): bool
    {
        $state = (string) ($exception->errorInfo[0] ?? $exception->getCode());

        return in_array($state, ['23505', '23000'], true)
            && str_contains($exception->getMessage(), 'bookings_user_id_idempotency_key_unique');
    }

    private function deleteStoredDocument(string $disk, string $path): void
    {
        if (! Storage::disk($disk)->delete($path)) {
            Log::error('Booking document cleanup failed after an unsuccessful booking submission.', [
                'path' => $path,
            ]);
        }
    }

    private function safeOriginalFilename(string $filename): string
    {
        $filename = basename(str_replace('\\', '/', $filename));
        $filename = str_replace(["\0", "\r", "\n"], '', $filename);
        $filename = mb_substr($filename, 0, 255);

        return $filename !== '' ? $filename : 'dokumen.pdf';
    }

    /**
     * @return array<string, mixed>
     */
    private function bookingSummary(Booking $booking): array
    {
        return [
            'id' => $booking->id,
            'ticket_number' => $booking->ticket_number,
            'status' => $booking->status,
            'facility_id' => $booking->facility_id,
            'facility_name' => $booking->facility->name,
            'title' => $booking->title,
            'participants' => $booking->participants,
            'starts_at' => $booking->starts_at->utc()->toISOString(),
            'ends_at' => $booking->ends_at->utc()->toISOString(),
            'document_name' => $booking->document?->original_filename,
            'submitted_at' => $booking->submitted_at->utc()->toISOString(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function bookingDetails(Booking $booking): array
    {
        return [
            ...$this->bookingSummary($booking),
            'organizer' => $booking->organizer,
            'pic_name' => $booking->pic_name,
            'pic_campus_id' => $booking->pic_campus_id,
            'description' => $booking->description,
            'rejection_reason' => $booking->rejection_reason,
            'status_events' => $booking->statusEvents
                ->map(fn ($event): array => [
                    'from_status' => $event->from_status,
                    'to_status' => $event->to_status,
                    'created_at' => $event->created_at->utc()->toISOString(),
                    'reason' => $event->reason,
                ])->all(),
            'can_cancel' => in_array($booking->status, [
                Booking::STATUS_PENDING,
                Booking::STATUS_APPROVED,
            ], true) && $booking->starts_at->isFuture(),
            'ticket_available' => $booking->status === Booking::STATUS_APPROVED,
        ];
    }
}
