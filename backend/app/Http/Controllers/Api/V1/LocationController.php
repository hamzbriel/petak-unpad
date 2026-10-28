<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LocationController
{
    public function index(Request $request): JsonResponse
    {
        $locations = Location::query()
            ->when($request->boolean('active_only', true), fn ($query) => $query->where('is_active', true))
            ->withCount('facilities')
            ->orderBy('name')
            ->get();

        return response()->json([
            'data' => $locations,
        ]);
    }
}
