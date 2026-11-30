<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Facility;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FacilityController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'location_id' => ['nullable', 'uuid'],
            'faculty_id' => ['nullable', 'uuid'],
            'capacity_min' => ['nullable', 'integer', 'min:1'],
            'amenity_ids' => ['nullable', 'array'],
            'amenity_ids.*' => ['uuid'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Facility::query()
            ->with(['faculty', 'location', 'images' => fn ($query) => $query->orderBy('sort_order')->orderBy('created_at'), 'amenities'])
            ->where('status', 'ACTIVE')
            ->where('bookable', true);

        if ($request->filled('search')) {
            $search = trim($request->string('search'));
            $pattern = "%{$search}%";
            $query->where(function ($builder) use ($pattern) {
                $builder->whereLike('name', $pattern)
                    ->orWhereLike('description', $pattern)
                    ->orWhereLike('kind', $pattern)
                    ->orWhereHas('location', fn ($location) => $location
                        ->whereLike('name', $pattern)
                        ->orWhereLike('building', $pattern)
                        ->orWhereLike('address', $pattern));
            });
        }

        if ($request->filled('location_id')) {
            $query->where('location_id', $request->string('location_id'));
        }

        if ($request->filled('faculty_id')) {
            $query->where('faculty_id', $request->string('faculty_id'));
        }

        if ($request->filled('capacity_min')) {
            $query->where('capacity', '>=', (int) $request->input('capacity_min'));
        }

        if ($request->filled('amenity_ids')) {
            $amenityIds = array_values(array_unique($request->input('amenity_ids')));
            $query->whereHas('amenities', fn ($builder) => $builder->whereIn('amenities.id', $amenityIds), '>=', count($amenityIds));
        }

        $perPage = (int) $request->input('per_page', 12);
        $facilities = $query->orderBy('name')->paginate($perPage);

        return response()->json([
            'data' => $facilities->items(),
            'meta' => [
                'current_page' => $facilities->currentPage(),
                'per_page' => $facilities->perPage(),
                'total' => $facilities->total(),
            ],
        ]);
    }

    public function show(string $facility): JsonResponse
    {
        $facilityModel = Facility::query()
            ->with(['faculty', 'location', 'images' => fn ($query) => $query->orderBy('sort_order')->orderBy('created_at'), 'amenities'])
            ->where('status', 'ACTIVE')
            ->findOrFail($facility);

        return response()->json([
            'data' => $facilityModel,
        ]);
    }
}
