<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\TicketVerification;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;

class TicketVerificationController extends Controller
{
    public function show(string $opaqueToken): JsonResponse
    {
        $verification = TicketVerification::query()
            ->with('booking.facility:id,name')
            ->where('token_hash', hash('sha256', $opaqueToken))
            ->first();

        if (! $verification || ! $verification->booking) {
            return $this->invalidResponse();
        }

        $booking = $verification->booking;
        $now = CarbonImmutable::now('UTC');
        $valid = $verification->revoked_at === null
            && $booking->status === Booking::STATUS_APPROVED
            && $now->greaterThanOrEqualTo($booking->starts_at)
            && $now->lessThan($booking->ends_at);

        return response()->json([
            'data' => [
                'valid' => $valid,
                'status' => $booking->status,
                'facility_name' => $booking->facility->name,
                'title' => $booking->title,
                'starts_at' => $booking->starts_at->utc()->toISOString(),
                'ends_at' => $booking->ends_at->utc()->toISOString(),
            ],
        ]);
    }

    private function invalidResponse(): JsonResponse
    {
        return response()->json([
            'data' => [
                'valid' => false,
                'status' => 'INVALID',
                'facility_name' => null,
                'title' => null,
                'starts_at' => null,
                'ends_at' => null,
            ],
        ]);
    }
}
