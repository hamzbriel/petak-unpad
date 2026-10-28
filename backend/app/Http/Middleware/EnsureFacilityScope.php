<?php

namespace App\Http\Middleware;

use App\Models\Facility;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureFacilityScope
{
    public function handle(Request $request, Closure $next, string $parameter = 'facility'): Response
    {
        $facility = $request->route($parameter);
        $facilityId = $facility instanceof Facility ? $facility->getKey() : $facility;

        abort_unless(
            is_string($facilityId) &&
            $request->user()?->administeredFacilities()->whereKey($facilityId)->exists(),
            403
        );

        return $next($request);
    }
}
