<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\FacilityClosure;
use App\Models\OccupancyBlock;
use App\Models\TicketVerification;
use App\Models\User;
use App\Notifications\BookingStatusNotification;
use App\Services\BookingRules;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $facilityIds = $this->scopedFacilityIds($request);

        $counts = [
            'pending' => Booking::query()->whereIn('facility_id', $facilityIds)->where('status', Booking::STATUS_PENDING)->count(),
            'approved' => Booking::query()->whereIn('facility_id', $facilityIds)->where('status', Booking::STATUS_APPROVED)->count(),
            'rejected' => Booking::query()->whereIn('facility_id', $facilityIds)->where('status', Booking::STATUS_REJECTED)->count(),
            'active_closures' => FacilityClosure::query()->whereIn('facility_id', $facilityIds)->whereNull('cancelled_at')->where('ends_at', '>', now('UTC'))->count(),
        ];

        return response()->json(['data' => $counts]);
    }

    public function bookings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:PENDING,APPROVED,REJECTED,CANCELLED,COMPLETED'],
            'facility_id' => ['nullable', 'uuid'],
            'start_at' => ['nullable', 'date'],
            'end_at' => ['nullable', 'date', 'after_or_equal:start_at'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $facilityIds = $this->scopedFacilityIds($request);
        $query = Booking::query()
            ->with(['facility:id,name', 'document:id,original_filename,size_bytes'])
            ->whereIn('facility_id', $facilityIds)
            ->when(isset($validated['facility_id']), fn ($builder) => $builder->where('facility_id', $validated['facility_id']))
            ->when(isset($validated['status']), fn ($builder) => $builder->where('status', $validated['status']))
            ->when(isset($validated['start_at']), fn ($builder) => $builder->where('starts_at', '>=', CarbonImmutable::parse($validated['start_at'])->utc()))
            ->when(isset($validated['end_at']), fn ($builder) => $builder->where('ends_at', '<=', CarbonImmutable::parse($validated['end_at'])->utc()))
            ->orderByRaw("CASE WHEN status = 'PENDING' THEN 0 ELSE 1 END")
            ->orderByDesc('submitted_at');

        $bookings = $query->paginate((int) ($validated['per_page'] ?? 20));

        return response()->json([
            'data' => $bookings->getCollection()->map(fn (Booking $booking): array => $this->bookingSummary($booking))->all(),
            'meta' => [
                'current_page' => $bookings->currentPage(),
                'per_page' => $bookings->perPage(),
                'total' => $bookings->total(),
            ],
        ]);
    }

    public function show(Request $request, string $booking): JsonResponse
    {
        $bookingModel = $this->scopedBooking($request, $booking)
            ->with(['facility:id,name,capacity,status,bookable,opens_at,closes_at', 'document', 'user:id,name,email', 'statusEvents'])
            ->firstOrFail();

        return response()->json([
            'data' => $this->bookingDetails($bookingModel),
        ]);
    }

    public function document(Request $request, string $booking): StreamedResponse
    {
        $bookingModel = $this->scopedBooking($request, $booking)->with('document')->firstOrFail();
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
        $bookingModel = $this->scopedBooking($request, $booking)->with('document')->firstOrFail();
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

    public function approve(Request $request, string $booking, BookingRules $bookingRules): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();

        try {
            $bookingModel = DB::transaction(function () use ($booking, $admin, $bookingRules): Booking {
                $locked = Booking::query()->whereKey($booking)->lockForUpdate()->firstOrFail();

                if (! $admin->administeredFacilities()->whereKey($locked->facility_id)->exists()) {
                    abort(403);
                }
                if ($locked->status !== Booking::STATUS_PENDING) {
                    return $this->invalidStateResponse($locked);
                }

                $facility = $locked->facility()->lockForUpdate()->firstOrFail();
                $bookingRules->validate($facility, (int) $locked->participants, $locked->starts_at, $locked->ends_at);

                $conflict = OccupancyBlock::query()
                    ->where('facility_id', $locked->facility_id)
                    ->where('active', true)
                    ->where('starts_at', '<', $locked->ends_at)
                    ->where('ends_at', '>', $locked->starts_at)
                    ->exists();

                if ($conflict) {
                    throw new BookingAdminConflict('Jadwal bentrok dengan peminjaman yang disetujui atau penutupan fasilitas.');
                }

                if (! $locked->document || ! Storage::disk($locked->document->storage_disk)->exists($locked->document->storage_path)) {
                    abort(404);
                }

                $occupancy = OccupancyBlock::query()->create([
                    'facility_id' => $locked->facility_id,
                    'source_type' => OccupancyBlock::SOURCE_BOOKING,
                    'booking_id' => $locked->id,
                    'starts_at' => $locked->starts_at,
                    'ends_at' => $locked->ends_at,
                    'active' => true,
                ]);

                $rawToken = Str::random(64);
                TicketVerification::query()->updateOrCreate(
                    ['booking_id' => $locked->id],
                    [
                        'token_hash' => hash('sha256', $rawToken),
                        'token_encrypted' => $rawToken,
                        'issued_at' => now('UTC'),
                        'revoked_at' => null,
                    ],
                );

                $locked->update([
                    'status' => Booking::STATUS_APPROVED,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now('UTC'),
                    'rejection_reason' => null,
                ]);
                $locked->statusEvents()->create([
                    'from_status' => Booking::STATUS_PENDING,
                    'to_status' => Booking::STATUS_APPROVED,
                    'actor_user_id' => $admin->id,
                    'reason' => null,
                    'created_at' => now('UTC'),
                ]);
                $locked->setRelation('facility', $facility);
                $locked->user()->firstOrFail()->notify(new BookingStatusNotification(
                    $locked,
                    "{$locked->title} di {$facility->name} disetujui. E-ticket sudah terbit.",
                ));
                $this->audit($admin, 'BOOKING_APPROVED', $locked, [
                    'facility_id' => $locked->facility_id,
                    'occupancy_block_id' => $occupancy->id,
                ]);

                return $locked->load(['facility:id,name', 'document:id,original_filename,size_bytes', 'statusEvents']);
            });
        } catch (BookingAdminConflict $exception) {
            $code = str_contains($exception->getMessage(), 'tidak lagi berstatus')
                ? 'INVALID_BOOKING_STATE'
                : 'BOOKING_CONFLICT';

            return $this->conflictResponse($code, $exception->getMessage());
        } catch (QueryException $exception) {
            if (in_array((string) ($exception->errorInfo[0] ?? $exception->getCode()), ['23P01', '23505'], true)) {
                return $this->conflictResponse('BOOKING_CONFLICT', 'Jadwal bentrok atau keputusan sudah diproses.');
            }

            throw $exception;
        }

        return response()->json(['data' => $this->bookingDetails($bookingModel)]);
    }

    public function reject(Request $request, string $booking): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:10', 'max:500'],
        ]);

        /** @var User $admin */
        $admin = $request->user();

        try {
            $bookingModel = DB::transaction(function () use ($booking, $admin, $validated): Booking {
                $locked = Booking::query()->whereKey($booking)->lockForUpdate()->firstOrFail();

                if (! $admin->administeredFacilities()->whereKey($locked->facility_id)->exists()) {
                    abort(403);
                }
                if ($locked->status !== Booking::STATUS_PENDING) {
                    throw new BookingAdminConflict('Pengajuan tidak lagi berstatus PENDING.');
                }

                $locked->update([
                    'status' => Booking::STATUS_REJECTED,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => now('UTC'),
                    'rejection_reason' => trim($validated['reason']),
                ]);
                $locked->statusEvents()->create([
                    'from_status' => Booking::STATUS_PENDING,
                    'to_status' => Booking::STATUS_REJECTED,
                    'actor_user_id' => $admin->id,
                    'reason' => trim($validated['reason']),
                    'created_at' => now('UTC'),
                ]);
                $locked->setRelation('facility', $locked->facility()->firstOrFail());
                $locked->user()->firstOrFail()->notify(new BookingStatusNotification(
                    $locked,
                    "{$locked->title} ditolak.",
                    trim($validated['reason']),
                ));
                $this->audit($admin, 'BOOKING_REJECTED', $locked, [
                    'facility_id' => $locked->facility_id,
                ]);

                return $locked->load(['facility:id,name', 'document:id,original_filename,size_bytes', 'statusEvents']);
            });
        } catch (BookingAdminConflict $exception) {
            return $this->conflictResponse('INVALID_BOOKING_STATE', $exception->getMessage());
        }

        return response()->json(['data' => $this->bookingDetails($bookingModel)]);
    }

    public function closures(Request $request): JsonResponse
    {
        $facilityIds = $this->scopedFacilityIds($request);
        $closures = FacilityClosure::query()
            ->with('facility:id,name')
            ->whereIn('facility_id', $facilityIds)
            ->orderByDesc('starts_at')
            ->paginate(20);

        return response()->json([
            'data' => $closures->getCollection()->map(fn (FacilityClosure $closure): array => [
                'id' => $closure->id,
                'facility_id' => $closure->facility_id,
                'facility_name' => $closure->facility->name,
                'starts_at' => $closure->starts_at->utc()->toISOString(),
                'ends_at' => $closure->ends_at->utc()->toISOString(),
                'reason' => $closure->reason,
                'cancelled_at' => $closure->cancelled_at?->utc()->toISOString(),
            ])->all(),
            'meta' => [
                'current_page' => $closures->currentPage(),
                'per_page' => $closures->perPage(),
                'total' => $closures->total(),
            ],
        ]);
    }

    public function createClosure(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'facility_id' => ['required', 'uuid'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'reason' => ['required', 'string', 'min:10', 'max:500'],
        ]);

        /** @var User $admin */
        $admin = $request->user();
        $facilityId = $validated['facility_id'];

        if (! $admin->administeredFacilities()->whereKey($facilityId)->exists()) {
            abort(403);
        }

        $startsAt = CarbonImmutable::parse($validated['starts_at'])->utc();
        $endsAt = CarbonImmutable::parse($validated['ends_at'])->utc();

        try {
            $closure = DB::transaction(function () use ($admin, $facilityId, $startsAt, $endsAt, $validated): FacilityClosure {
                DB::table('facilities')->where('id', $facilityId)->lockForUpdate()->first();

                $conflict = OccupancyBlock::query()
                    ->where('facility_id', $facilityId)
                    ->where('active', true)
                    ->where('starts_at', '<', $endsAt)
                    ->where('ends_at', '>', $startsAt)
                    ->exists();
                if ($conflict) {
                    throw new BookingAdminConflict('Penutupan bentrok dengan peminjaman yang disetujui atau penutupan aktif.');
                }

                $closure = FacilityClosure::query()->create([
                    'facility_id' => $facilityId,
                    'created_by' => $admin->id,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'reason' => trim($validated['reason']),
                ]);
                $occupancy = OccupancyBlock::query()->create([
                    'facility_id' => $facilityId,
                    'source_type' => OccupancyBlock::SOURCE_CLOSURE,
                    'closure_id' => $closure->id,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'active' => true,
                ]);
                $this->audit($admin, 'CLOSURE_CREATED', $closure, [
                    'facility_id' => $facilityId,
                    'occupancy_block_id' => $occupancy->id,
                ]);

                return $closure;
            });
        } catch (BookingAdminConflict $exception) {
            return $this->conflictResponse('CLOSURE_CONFLICT', $exception->getMessage());
        } catch (QueryException $exception) {
            if (in_array((string) ($exception->errorInfo[0] ?? $exception->getCode()), ['23P01', '23505'], true)) {
                return $this->conflictResponse('CLOSURE_CONFLICT', 'Penutupan bentrok dengan jadwal aktif.');
            }

            throw $exception;
        }

        return response()->json([
            'data' => [
                'id' => $closure->id,
                'facility_id' => $closure->facility_id,
                'starts_at' => $closure->starts_at->utc()->toISOString(),
                'ends_at' => $closure->ends_at->utc()->toISOString(),
                'reason' => $closure->reason,
                'cancelled_at' => null,
            ],
        ], 201);
    }

    public function cancelClosure(Request $request, string $closure): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();

        try {
            $closureModel = DB::transaction(function () use ($closure, $admin): FacilityClosure {
                $locked = FacilityClosure::query()->whereKey($closure)->lockForUpdate()->firstOrFail();
                if (! $admin->administeredFacilities()->whereKey($locked->facility_id)->exists()) {
                    abort(403);
                }
                if ($locked->cancelled_at) {
                    throw new BookingAdminConflict('Penutupan sudah dibatalkan.');
                }

                $locked->update(['cancelled_at' => now('UTC')]);
                OccupancyBlock::query()
                    ->where('closure_id', $locked->id)
                    ->where('active', true)
                    ->update(['active' => false]);
                $this->audit($admin, 'CLOSURE_CANCELLED', $locked, [
                    'facility_id' => $locked->facility_id,
                ]);

                return $locked;
            });
        } catch (BookingAdminConflict $exception) {
            return $this->conflictResponse('INVALID_CLOSURE_STATE', $exception->getMessage());
        }

        return response()->json([
            'data' => [
                'id' => $closureModel->id,
                'facility_id' => $closureModel->facility_id,
                'starts_at' => $closureModel->starts_at->utc()->toISOString(),
                'ends_at' => $closureModel->ends_at->utc()->toISOString(),
                'reason' => $closureModel->reason,
                'cancelled_at' => $closureModel->cancelled_at?->utc()->toISOString(),
            ],
        ]);
    }

    private function scopedFacilityIds(Request $request)
    {
        /** @var User $admin */
        $admin = $request->user();

        return $admin->administeredFacilities()->pluck('facilities.id');
    }

    private function scopedBooking(Request $request, string $booking)
    {
        /** @var User $admin */
        $admin = $request->user();

        return Booking::query()
            ->whereKey($booking)
            ->whereIn('facility_id', $admin->administeredFacilities()->select('facilities.id'));
    }

    private function invalidStateResponse(Booking $booking): never
    {
        throw new BookingAdminConflict('Pengajuan tidak lagi berstatus PENDING.');
    }

    private function audit(User $admin, string $action, object $subject, array $metadata): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $admin->id,
            'action' => $action,
            'subject_type' => $subject instanceof Booking ? 'BOOKING' : 'FACILITY_CLOSURE',
            'subject_id' => $subject->getKey(),
            'metadata' => $metadata,
            'created_at' => now('UTC'),
        ]);
    }

    private function conflictResponse(string $code, string $message): JsonResponse
    {
        return response()->json([
            'error' => [
                'code' => $code,
                'message' => $message,
                'details' => [],
            ],
        ], 409);
    }

    private function bookingSummary(Booking $booking): array
    {
        return [
            'id' => $booking->id,
            'ticket_number' => $booking->ticket_number,
            'status' => $booking->status,
            'facility_id' => $booking->facility_id,
            'facility_name' => $booking->facility->name,
            'title' => $booking->title,
            'organizer' => $booking->organizer,
            'participants' => $booking->participants,
            'starts_at' => $booking->starts_at->utc()->toISOString(),
            'ends_at' => $booking->ends_at->utc()->toISOString(),
            'document_name' => $booking->document?->original_filename,
            'submitted_at' => $booking->submitted_at->utc()->toISOString(),
        ];
    }

    private function bookingDetails(Booking $booking): array
    {
        $submitter = $booking->relationLoaded('user') ? $booking->user : null;

        return [
            ...$this->bookingSummary($booking),
            'pic_name' => $booking->pic_name,
            'pic_campus_id' => $booking->pic_campus_id,
            'description' => $booking->description,
            'submitter' => $submitter ? [
                'id' => $submitter->id,
                'name' => $submitter->name,
            ] : null,
            'reviewed_by' => $booking->reviewed_by,
            'reviewed_at' => $booking->reviewed_at?->utc()->toISOString(),
            'rejection_reason' => $booking->rejection_reason,
            'status_events' => $booking->statusEvents
                ->map(fn ($event): array => [
                    'from_status' => $event->from_status,
                    'to_status' => $event->to_status,
                    'created_at' => $event->created_at->utc()->toISOString(),
                    'reason' => $event->reason,
                ])->all(),
        ];
    }
}

class BookingAdminConflict extends \RuntimeException {}
