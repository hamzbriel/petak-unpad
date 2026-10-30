<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Facility;
use App\Models\OccupancyBlock;
use Carbon\CarbonImmutable;

class AvailabilityService
{
    /**
     * @return array<string, mixed>
     */
    public function forFacility(Facility $facility, CarbonImmutable $startAt, CarbonImmutable $endAt): array
    {
        $blocks = OccupancyBlock::query()
            ->where('facility_id', $facility->id)
            ->where('active', true)
            ->where('starts_at', '<', $endAt)
            ->where('ends_at', '>', $startAt)
            ->orderBy('starts_at')
            ->get(['source_type', 'starts_at', 'ends_at']);

        $pendingCount = Booking::query()
            ->where('facility_id', $facility->id)
            ->where('status', Booking::STATUS_PENDING)
            ->where('starts_at', '<', $endAt)
            ->where('ends_at', '>', $startAt)
            ->count();

        return [
            'facility_id' => $facility->id,
            'facility_name' => $facility->name,
            'timezone' => 'Asia/Jakarta',
            'range' => [
                'start_at' => $startAt->toISOString(),
                'end_at' => $endAt->toISOString(),
            ],
            'operating_hours' => [
                'opens_at' => $facility->opens_at ? substr((string) $facility->opens_at, 0, 5) : '07:00',
                'closes_at' => $facility->closes_at ? substr((string) $facility->closes_at, 0, 5) : '22:00',
            ],
            'blocked_intervals' => $blocks->map(fn (OccupancyBlock $block): array => [
                'starts_at' => $block->starts_at->utc()->toISOString(),
                'ends_at' => $block->ends_at->utc()->toISOString(),
                'type' => $block->source_type,
                'label' => $block->source_type === OccupancyBlock::SOURCE_CLOSURE ? 'Ditutup' : 'Tidak tersedia',
            ])->all(),
            'pending_count' => $pendingCount,
        ];
    }
}
