<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Rules\Iso8601Timestamp;
use App\Services\FacilityRecommendationService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class RecommendationController extends Controller
{
    public function index(Request $request, FacilityRecommendationService $recommendations): JsonResponse
    {
        $validated = $request->validate([
            'participants' => ['required', 'integer', 'min:1', 'max:100000'],
            'start_at' => ['required', 'date', new Iso8601Timestamp],
            'end_at' => ['required', 'date', new Iso8601Timestamp],
            'location_id' => ['nullable', 'uuid', 'exists:locations,id'],
            'amenity_ids' => ['nullable', 'array', 'max:20'],
            'amenity_ids.*' => ['uuid', 'distinct', 'exists:amenities,id'],
        ]);

        $startAt = CarbonImmutable::parse($validated['start_at'])->utc();
        $endAt = CarbonImmutable::parse($validated['end_at'])->utc();

        if ($startAt->greaterThanOrEqualTo($endAt)) {
            throw ValidationException::withMessages([
                'end_at' => 'Waktu selesai harus setelah waktu mulai.',
            ]);
        }

        if ($startAt->setTimezone('Asia/Jakarta')->toDateString() !== $endAt->setTimezone('Asia/Jakarta')->toDateString()) {
            throw ValidationException::withMessages([
                'end_at' => 'Waktu mulai dan selesai harus berada pada tanggal yang sama.',
            ]);
        }

        $data = $recommendations->recommend(
            (int) $validated['participants'],
            $startAt,
            $endAt,
            $validated['location_id'] ?? null,
            $validated['amenity_ids'] ?? [],
        );

        return response()->json([
            'data' => $data,
            'meta' => [
                'participants' => (int) $validated['participants'],
                'start_at' => $startAt->toISOString(),
                'end_at' => $endAt->toISOString(),
                'timezone' => 'Asia/Jakarta',
                'result_count' => count($data),
            ],
        ]);
    }
}
