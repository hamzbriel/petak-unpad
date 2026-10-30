<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Facility;
use App\Rules\Iso8601Timestamp;
use App\Services\AvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AvailabilityController extends Controller
{
    public function show(Request $request, string $facility, AvailabilityService $availability): JsonResponse
    {
        $validated = $request->validate([
            'start_at' => ['required', 'date', new Iso8601Timestamp],
            'end_at' => ['required', 'date', new Iso8601Timestamp],
        ]);

        $startAt = CarbonImmutable::parse($validated['start_at'])->utc();
        $endAt = CarbonImmutable::parse($validated['end_at'])->utc();

        $this->validateRange($startAt, $endAt);

        $facilityModel = Facility::query()
            ->where('status', 'ACTIVE')
            ->where('bookable', true)
            ->findOrFail($facility);

        return response()->json([
            'data' => $availability->forFacility($facilityModel, $startAt, $endAt),
        ]);
    }

    private function validateRange(CarbonImmutable $startAt, CarbonImmutable $endAt): void
    {
        if ($startAt->greaterThanOrEqualTo($endAt)) {
            throw ValidationException::withMessages([
                'end_at' => ['Waktu akhir harus setelah waktu awal.'],
            ]);
        }

        if ($startAt->diffInSeconds($endAt) > 31 * 24 * 60 * 60) {
            throw ValidationException::withMessages([
                'end_at' => ['Rentang ketersediaan maksimal 31 hari.'],
            ]);
        }
    }
}
