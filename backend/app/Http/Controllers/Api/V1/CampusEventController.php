<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CampusEvent;
use App\Models\User;
use App\Rules\Iso8601Timestamp;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class CampusEventController extends Controller
{
    public function publicIndex(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:12'],
        ]);
        $perPage = (int) ($validated['per_page'] ?? 6);

        $query = CampusEvent::query()
            ->with('facility:id,name')
            ->whereNull('cancelled_at')
            ->where('ends_at', '>=', now('UTC'));
        $total = (clone $query)->count();
        $events = $query->orderBy('starts_at')->limit($perPage)->get();

        return response()->json([
            'data' => $events->map(fn (CampusEvent $event): array => $this->publicEventData($event))->all(),
            'meta' => [
                'total' => $total,
                'per_page' => $perPage,
                'timezone' => 'Asia/Jakarta',
            ],
        ]);
    }

    public function adminIndex(Request $request): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();
        $facilities = $admin->administeredFacilities()
            ->where('facilities.status', 'ACTIVE')
            ->orderBy('facilities.name')
            ->get(['facilities.id', 'facilities.name']);
        $facilityIds = $admin->administeredFacilities()->select('facilities.id');
        $events = CampusEvent::query()
            ->with('facility:id,name')
            ->whereIn('facility_id', $facilityIds)
            ->where('ends_at', '>=', now('UTC'))
            ->orderBy('starts_at')
            ->get();

        return response()->json([
            'data' => $events->map(fn (CampusEvent $event): array => $this->adminEventData($event))->all(),
            'meta' => [
                'total' => $events->count(),
                'facilities' => $facilities->map(fn ($facility): array => [
                    'id' => $facility->id,
                    'name' => $facility->name,
                ])->all(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'facility_id' => ['required', 'uuid', 'exists:facilities,id'],
            'title' => ['required', 'string', 'min:3', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'starts_at' => ['required', 'date', new Iso8601Timestamp, 'after:now'],
            'ends_at' => ['required', 'date', new Iso8601Timestamp, 'after:starts_at'],
        ]);

        /** @var User $admin */
        $admin = $request->user();
        $startsAt = CarbonImmutable::parse($validated['starts_at'])->utc();
        $endsAt = CarbonImmutable::parse($validated['ends_at'])->utc();

        $event = DB::transaction(function () use ($admin, $validated, $startsAt, $endsAt): CampusEvent {
            $facilityIsScopedAndActive = $admin->administeredFacilities()
                ->whereKey($validated['facility_id'])
                ->where('facilities.status', 'ACTIVE')
                ->exists();

            if (! $facilityIsScopedAndActive) {
                abort(403);
            }

            $event = CampusEvent::query()->create([
                'facility_id' => $validated['facility_id'],
                'created_by' => $admin->id,
                'title' => trim($validated['title']),
                'description' => isset($validated['description']) ? trim($validated['description']) : null,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
            ]);

            $this->audit($admin, 'CAMPUS_EVENT_CREATED', $event);

            return $event->load('facility:id,name');
        });

        return response()->json([
            'data' => $this->adminEventData($event),
        ], 201);
    }

    public function cancel(Request $request, string $event): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user();

        try {
            $eventModel = DB::transaction(function () use ($admin, $event): CampusEvent {
                $locked = CampusEvent::query()->whereKey($event)->lockForUpdate()->firstOrFail();

                if (! $admin->administeredFacilities()->whereKey($locked->facility_id)->exists()) {
                    abort(404);
                }

                if ($locked->cancelled_at) {
                    throw new CampusEventConflict('Kegiatan sudah dibatalkan.');
                }

                $locked->update(['cancelled_at' => now('UTC')]);
                $this->audit($admin, 'CAMPUS_EVENT_CANCELLED', $locked);

                return $locked->load('facility:id,name');
            });
        } catch (CampusEventConflict $exception) {
            return response()->json([
                'error' => [
                    'code' => 'EVENT_ALREADY_CANCELLED',
                    'message' => $exception->getMessage(),
                    'details' => [],
                ],
            ], 409);
        }

        return response()->json([
            'data' => $this->adminEventData($eventModel),
        ]);
    }

    private function publicEventData(CampusEvent $event): array
    {
        return [
            'id' => $event->id,
            'title' => $event->title,
            'description' => $event->description,
            'facility_name' => $event->facility->name,
            'starts_at' => $event->starts_at->utc()->toISOString(),
            'ends_at' => $event->ends_at->utc()->toISOString(),
        ];
    }

    private function adminEventData(CampusEvent $event): array
    {
        return [
            ...$this->publicEventData($event),
            'facility_id' => $event->facility_id,
            'cancelled_at' => $event->cancelled_at?->utc()->toISOString(),
        ];
    }

    private function audit(User $admin, string $action, CampusEvent $event): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $admin->id,
            'action' => $action,
            'subject_type' => 'CAMPUS_EVENT',
            'subject_id' => $event->id,
            'metadata' => [
                'facility_id' => $event->facility_id,
            ],
            'created_at' => now('UTC'),
        ]);
    }
}

class CampusEventConflict extends RuntimeException {}
