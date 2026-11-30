<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Facility;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class FacilityRecommendationService
{
    public function __construct(private readonly BookingRules $bookingRules) {}

    /**
     * @param  array<int, string>  $amenityIds
     * @return array<int, array<string, mixed>>
     */
    public function recommend(
        int $participants,
        CarbonImmutable $startAt,
        CarbonImmutable $endAt,
        ?string $preferredLocationId,
        array $amenityIds,
    ): array {
        $amenityIds = array_values(array_unique($amenityIds));
        $candidates = Facility::query()
            ->with([
                'faculty:id,code,name,color,secondary_color,sort_order,is_active',
                'location:id,name,building,address,is_active',
                'amenities:id,key,label',
                'images:id,facility_id,path,alt_text,sort_order,is_primary',
            ])
            ->where('status', 'ACTIVE')
            ->where('bookable', true)
            ->where('capacity', '>=', $participants)
            ->whereDoesntHave('occupancyBlocks', function ($query) use ($startAt, $endAt): void {
                $query->where('active', true)
                    ->where('starts_at', '<', $endAt)
                    ->where('ends_at', '>', $startAt);
            })
            ->get();

        $bookingRules = $this->bookingRules;
        $available = $candidates->filter(function (Facility $facility) use ($bookingRules, $participants, $startAt, $endAt): bool {
            try {
                $bookingRules->validate($facility, $participants, $startAt, $endAt);
            } catch (ValidationException) {
                return false;
            }

            return true;
        });

        $available = $this->sortRecommendations($available, $preferredLocationId, $amenityIds);
        $facilityIds = $available->modelKeys();
        $pendingCounts = $facilityIds === []
            ? collect()
            : Booking::query()
                ->whereIn('facility_id', $facilityIds)
                ->where('status', Booking::STATUS_PENDING)
                ->where('starts_at', '<', $endAt)
                ->where('ends_at', '>', $startAt)
                ->select('facility_id')
                ->selectRaw('COUNT(*) AS pending_count')
                ->groupBy('facility_id')
                ->pluck('pending_count', 'facility_id');

        return $available->map(function (Facility $facility) use ($amenityIds, $pendingCounts): array {
            $facilityData = $facility->toArray();
            $facilityData['pending_count'] = (int) ($pendingCounts[$facility->id] ?? 0);
            $facilityData['matched_amenity_count'] = $facility->amenities
                ->whereIn('id', $amenityIds)
                ->count();

            return $facilityData;
        })->values()->all();
    }

    /**
     * @param  Collection<int, Facility>  $facilities
     * @param  array<int, string>  $amenityIds
     * @return Collection<int, Facility>
     */
    private function sortRecommendations(
        Collection $facilities,
        ?string $preferredLocationId,
        array $amenityIds,
    ): Collection {
        return $facilities->sort(function (Facility $left, Facility $right) use ($preferredLocationId, $amenityIds): int {
            $leftAmenityMatch = $left->amenities->whereIn('id', $amenityIds)->count();
            $rightAmenityMatch = $right->amenities->whereIn('id', $amenityIds)->count();

            if ($leftAmenityMatch !== $rightAmenityMatch) {
                return $rightAmenityMatch <=> $leftAmenityMatch;
            }

            if ($left->capacity !== $right->capacity) {
                return $left->capacity <=> $right->capacity;
            }

            $leftLocationMatch = $preferredLocationId !== null && $left->location_id === $preferredLocationId;
            $rightLocationMatch = $preferredLocationId !== null && $right->location_id === $preferredLocationId;

            if ($leftLocationMatch !== $rightLocationMatch) {
                return $rightLocationMatch <=> $leftLocationMatch;
            }

            return strnatcasecmp($left->name, $right->name);
        })->values();
    }
}
