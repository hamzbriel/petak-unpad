<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\OccupancyBlock;
use App\Models\TicketVerification;
use App\Models\User;
use App\Notifications\BookingStatusNotification;
use Barryvdh\DomPDF\Facade\Pdf;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\Writer\SvgWriter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class BookingLifecycleController extends Controller
{
    public function cancel(Request $request, string $booking): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        /** @var User $user */
        $user = $request->user();
        $result = DB::transaction(function () use ($booking, $user, $validated): array {
            $locked = Booking::query()
                ->where('user_id', $user->id)
                ->whereKey($booking)
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($locked->status, [Booking::STATUS_PENDING, Booking::STATUS_APPROVED], true)) {
                return ['error' => 'INVALID_BOOKING_STATE'];
            }

            if (! $locked->starts_at->isFuture()) {
                return ['error' => 'CANCELLATION_WINDOW_CLOSED'];
            }

            if ($locked->status === Booking::STATUS_APPROVED) {
                $releasedBlocks = OccupancyBlock::query()
                    ->where('booking_id', $locked->id)
                    ->where('active', true)
                    ->update(['active' => false]);

                if ($releasedBlocks !== 1) {
                    throw new \LogicException('Approved booking must have exactly one active occupancy block.');
                }

                TicketVerification::query()
                    ->where('booking_id', $locked->id)
                    ->whereNull('revoked_at')
                    ->update(['revoked_at' => now('UTC')]);
            }

            $fromStatus = $locked->status;
            $reason = isset($validated['reason']) ? trim($validated['reason']) : null;
            $locked->update(['status' => Booking::STATUS_CANCELLED]);
            $locked->statusEvents()->create([
                'from_status' => $fromStatus,
                'to_status' => Booking::STATUS_CANCELLED,
                'actor_user_id' => $user->id,
                'reason' => $reason !== '' ? $reason : null,
                'created_at' => now('UTC'),
            ]);

            $user->notify(new BookingStatusNotification(
                $locked,
                "{$locked->title} dibatalkan.",
                $reason !== '' ? $reason : null,
            ));

            return [
                'booking_id' => $locked->id,
                'status' => $locked->status,
            ];
        });

        if (isset($result['error'])) {
            $messages = [
                'INVALID_BOOKING_STATE' => 'Peminjaman ini tidak dapat dibatalkan pada status saat ini.',
                'CANCELLATION_WINDOW_CLOSED' => 'Peminjaman tidak dapat dibatalkan setelah waktu mulai.',
            ];

            return response()->json([
                'error' => [
                    'code' => $result['error'],
                    'message' => $messages[$result['error']],
                    'details' => [],
                ],
            ], 409);
        }

        return response()->json([
            'data' => [
                'id' => $result['booking_id'],
                'status' => $result['status'],
                'can_cancel' => false,
                'ticket_available' => false,
            ],
        ]);
    }

    public function ticketPdf(Request $request, string $booking): Response|JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $issuedTicket = DB::transaction(function () use ($booking, $user): array {
            $locked = Booking::query()
                ->where('user_id', $user->id)
                ->whereKey($booking)
                ->with('facility')
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== Booking::STATUS_APPROVED) {
                return ['error' => 'TICKET_NOT_AVAILABLE'];
            }

            $verification = TicketVerification::query()
                ->where('booking_id', $locked->id)
                ->lockForUpdate()
                ->first();

            if ($verification?->revoked_at !== null) {
                return ['error' => 'TICKET_REVOKED'];
            }

            if (! $verification) {
                $token = Str::random(64);
                $verification = TicketVerification::query()->create([
                    'booking_id' => $locked->id,
                    'token_hash' => hash('sha256', $token),
                    'token_encrypted' => $token,
                    'issued_at' => now('UTC'),
                ]);
            } elseif ($verification->token_encrypted === null) {
                $token = Str::random(64);
                $verification->update([
                    'token_hash' => hash('sha256', $token),
                    'token_encrypted' => $token,
                    'issued_at' => now('UTC'),
                ]);
            } else {
                $token = $verification->token_encrypted;
            }

            return [
                'booking' => $locked,
                'token' => $token,
            ];
        });

        if (isset($issuedTicket['error'])) {
            $message = $issuedTicket['error'] === 'TICKET_REVOKED'
                ? 'E-ticket telah dicabut.'
                : 'E-ticket hanya tersedia untuk peminjaman yang disetujui.';

            return response()->json([
                'error' => [
                    'code' => $issuedTicket['error'],
                    'message' => $message,
                    'details' => [],
                ],
            ], 409);
        }

        /** @var Booking $bookingModel */
        $bookingModel = $issuedTicket['booking'];
        $frontendOrigin = (string) config('cors.allowed_origins.0', config('app.url'));
        $verificationUrl = rtrim($frontendOrigin, '/').'/tickets/verify/'.rawurlencode($issuedTicket['token']);
        $qrCode = new QrCode(
            data: $verificationUrl,
            errorCorrectionLevel: ErrorCorrectionLevel::High,
            size: 300,
            margin: 8,
        );
        $qrCodeDataUri = (new SvgWriter)->write($qrCode)->getDataUri();

        $pdf = Pdf::loadView('tickets.booking', [
            'booking' => $bookingModel,
            'qrCodeDataUri' => $qrCodeDataUri,
        ])->setPaper('a4', 'portrait')->output();

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$bookingModel->ticket_number.'.pdf"',
            'Cache-Control' => 'private, no-store, max-age=0',
            'Pragma' => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
