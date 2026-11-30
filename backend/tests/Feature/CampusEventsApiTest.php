<?php

namespace Tests\Feature;

use App\Models\CampusEvent;
use App\Models\Facility;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\FacilityCatalogSeeder;
use Tests\Concerns\RefreshDatabaseSafely;
use Tests\TestCase;

class CampusEventsApiTest extends TestCase
{
    use RefreshDatabaseSafely;

    private User $admin;

    private User $user;

    private Facility $facility;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-12-01 00:00:00 UTC');
        $this->seed(FacilityCatalogSeeder::class);

        $this->facility = Facility::query()->where('opens_at', '07:00:00')->firstOrFail();
        $this->admin = User::factory()->create([
            'is_active' => true,
            'role' => User::ROLE_SARPRAS_ADMIN,
        ]);
        $this->user = User::factory()->create([
            'is_active' => true,
            'role' => User::ROLE_USER,
        ]);
        $this->admin->administeredFacilities()->attach($this->facility->id);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_public_feed_shows_only_upcoming_non_cancelled_events_without_private_admin_fields(): void
    {
        $first = $this->createEvent(
            $this->facility,
            'Pameran Kampus',
            CarbonImmutable::parse('2026-12-02T03:00:00Z'),
            CarbonImmutable::parse('2026-12-02T05:00:00Z'),
        );
        $this->createEvent(
            $this->facility,
            'Diskusi Terbuka',
            CarbonImmutable::parse('2026-12-03T03:00:00Z'),
            CarbonImmutable::parse('2026-12-03T05:00:00Z'),
        );
        $this->createEvent(
            $this->facility,
            'Kegiatan Selesai',
            CarbonImmutable::parse('2026-11-30T03:00:00Z'),
            CarbonImmutable::parse('2026-11-30T05:00:00Z'),
        );
        $cancelled = $this->createEvent(
            $this->facility,
            'Kegiatan Dibatalkan',
            CarbonImmutable::parse('2026-12-01T04:00:00Z'),
            CarbonImmutable::parse('2026-12-01T05:00:00Z'),
        );
        $cancelled->update(['cancelled_at' => now('UTC')]);

        $response = $this->getJson('/api/v1/events?per_page=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $first->id)
            ->assertJsonPath('data.0.title', 'Pameran Kampus')
            ->assertJsonPath('data.0.facility_name', $this->facility->name)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.per_page', 1);

        $this->assertSame(
            ['id', 'title', 'description', 'facility_name', 'starts_at', 'ends_at'],
            array_keys($response->json('data.0')),
        );
    }

    public function test_admin_can_create_scoped_public_event_and_unauthorized_users_cannot_manage_events(): void
    {
        $startsAt = CarbonImmutable::now('UTC')->addDays(2);
        $endsAt = $startsAt->addHours(2);
        $outsideFacility = Facility::query()->whereKeyNot($this->facility->id)->firstOrFail();

        $response = $this->actingAs($this->admin)
            ->postJson('/api/v1/admin/events', [
                'facility_id' => $this->facility->id,
                'title' => 'Seminar Kampus',
                'description' => 'Seminar terbuka untuk civitas akademika.',
                'starts_at' => $startsAt->toISOString(),
                'ends_at' => $endsAt->toISOString(),
            ])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Seminar Kampus')
            ->assertJsonPath('data.facility_name', $this->facility->name)
            ->assertJsonPath('data.cancelled_at', null);

        $eventId = $response->json('data.id');
        $this->assertDatabaseHas('campus_events', [
            'id' => $eventId,
            'created_by' => $this->admin->id,
            'facility_id' => $this->facility->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'actor_user_id' => $this->admin->id,
            'action' => 'CAMPUS_EVENT_CREATED',
            'subject_type' => 'CAMPUS_EVENT',
            'subject_id' => $eventId,
        ]);

        $this->actingAs($this->admin)
            ->postJson('/api/v1/admin/events', [
                'facility_id' => $outsideFacility->id,
                'title' => 'Kegiatan di luar cakupan',
                'starts_at' => $startsAt->toISOString(),
                'ends_at' => $endsAt->toISOString(),
            ])
            ->assertForbidden();

        $this->actingAs($this->user)
            ->getJson('/api/v1/admin/events')
            ->assertForbidden();

        $this->actingAs($this->admin)
            ->getJson('/api/v1/admin/events')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.facilities.0.id', $this->facility->id);
    }

    public function test_admin_can_cancel_scoped_event_and_repeat_cancellation_conflicts(): void
    {
        $event = $this->createEvent(
            $this->facility,
            'Pertunjukan Musik',
            CarbonImmutable::now('UTC')->addDays(1),
            CarbonImmutable::now('UTC')->addDays(1)->addHours(2),
        );
        $outsideFacility = Facility::query()->whereKeyNot($this->facility->id)->firstOrFail();
        $outsideEvent = $this->createEvent(
            $outsideFacility,
            'Kegiatan di luar cakupan',
            CarbonImmutable::now('UTC')->addDays(1),
            CarbonImmutable::now('UTC')->addDays(1)->addHours(2),
        );

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/events/{$outsideEvent->id}/cancel")
            ->assertNotFound();

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/events/{$event->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.cancelled_at', CarbonImmutable::now('UTC')->toISOString());

        $this->assertDatabaseHas('audit_logs', [
            'actor_user_id' => $this->admin->id,
            'action' => 'CAMPUS_EVENT_CANCELLED',
            'subject_type' => 'CAMPUS_EVENT',
            'subject_id' => $event->id,
        ]);
        $this->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonMissing(['id' => $event->id]);

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/events/{$event->id}/cancel")
            ->assertConflict()
            ->assertJsonPath('error.code', 'EVENT_ALREADY_CANCELLED');
    }

    public function test_event_creation_requires_valid_future_interval(): void
    {
        $response = $this->actingAs($this->admin)
            ->postJson('/api/v1/admin/events', [
                'facility_id' => $this->facility->id,
                'title' => 'Hi',
                'starts_at' => CarbonImmutable::now('UTC')->addDays(1)->toISOString(),
                'ends_at' => CarbonImmutable::now('UTC')->toISOString(),
            ]);
        $response->assertUnprocessable()
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonStructure([
                'error' => [
                    'details' => [
                        'fields' => ['title', 'ends_at'],
                    ],
                ],
            ]);
    }

    private function createEvent(
        Facility $facility,
        string $title,
        CarbonImmutable $startsAt,
        CarbonImmutable $endsAt,
    ): CampusEvent {
        return CampusEvent::query()->create([
            'title' => $title,
            'description' => 'Informasi publik kegiatan.',
            'facility_id' => $facility->id,
            'created_by' => $this->admin->id,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
        ]);
    }
}
