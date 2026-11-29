<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Faculty;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FacultyController
{
    public function index(Request $request): JsonResponse
    {
        $faculties = Faculty::query()
            ->when($request->boolean('active_only', true), fn ($query) => $query->where('is_active', true))
            ->withCount([
                'facilities' => fn ($query) => $query
                    ->where('status', 'ACTIVE')
                    ->where('bookable', true),
            ])
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'data' => $faculties,
        ]);
    }
}
