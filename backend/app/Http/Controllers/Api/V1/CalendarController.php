<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Facility;
use App\Models\OccupancyBlock;
use App\Rules\Iso8601Timestamp;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CalendarController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'facility_id' => ['nullable', 'uuid', 'exists:facilities,id'],
            'start_at' => ['required', 'date', new Iso8601Timestamp],
            'end_at' => ['required', 'date', new Iso8601Timestamp],
        ]);

        $startAt = CarbonImmutable::parse($validated['start_at'])->utc();
        $endAt = CarbonImmutable::parse($validated['end_at'])->utc();

        if ($startAt->greaterThanOrEqualTo($endAt)) {
            throw ValidationException::withMessages([
                'end_at' => ['Waktu akhir harus setelah waktu awal.'],
            ]);
        }

        if ($startAt->diffInSeconds($endAt) > 31 * 24 * 60 * 60) {
            throw ValidationException::withMessages([
                'end_at' => ['Rentang kalender maksimal 31 hari.'],
            ]);
        }

        $facilities = Facility::query()
            ->where('status', 'ACTIVE')
            ->where('bookable', true)
            ->when(
                isset($validated['facility_id']),
                fn ($query) => $query->where('id', $validated['facility_id'])
            )
            ->pluck('id');

        $events = OccupancyBlock::query()
            ->with('facility:id,name')
            ->whereIn('facility_id', $facilities)
            ->where('active', true)
            ->where('starts_at', '<', $endAt)
            ->where('ends_at', '>', $startAt)
            ->orderBy('starts_at')
            ->get()
            ->map(fn (OccupancyBlock $block): array => [
                'id' => $block->id,
                'facility_id' => $block->facility_id,
                'facility_name' => $block->facility->name,
                'starts_at' => $block->starts_at->utc()->toISOString(),
                'ends_at' => $block->ends_at->utc()->toISOString(),
                'type' => $block->source_type,
                'label' => $block->source_type === OccupancyBlock::SOURCE_CLOSURE ? 'Ditutup' : 'Tidak tersedia',
            ]);

        return response()->json([
            'data' => $events,
            'meta' => [
                'timezone' => 'Asia/Jakarta',
                'start_at' => $startAt->toISOString(),
                'end_at' => $endAt->toISOString(),
            ],
        ]);
    }
}
