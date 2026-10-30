<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\BookingStatusEvent;
use App\Models\Facility;
use App\Models\OccupancyBlock;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class OccupancyConstraintPostgresTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Facility $facility;

    protected function setUp(): void
    {
        parent::setUp();

        if (config('database.default') !== 'pgsql') {
            $this->markTestSkipped('PostgreSQL exclusion constraints require the dedicated PostgreSQL test database.');
        }

        $this->seed(FacilityCatalogSeeder::class);
        $this->user = User::factory()->create(['is_active' => true]);
        $this->facility = Facility::query()->firstOrFail();
    }

    public function test_overlapping_active_occupancy_blocks_for_the_same_facility_are_rejected(): void
    {
        $this->createClosureBlock($this->facility, '2026-11-02T02:00:00Z', '2026-11-02T04:00:00Z');

        try {
            $this->createClosureBlock($this->facility, '2026-11-02T03:00:00Z', '2026-11-02T05:00:00Z');
        } catch (QueryException $exception) {
            $this->assertSame('23P01', $exception->getCode());

            return;
        }

        $this->fail('The PostgreSQL exclusion constraint should reject overlapping occupancy.');
    }

    public function test_adjacent_intervals_and_different_facilities_can_overlap(): void
    {
        $otherFacility = Facility::query()->where('id', '<>', $this->facility->id)->firstOrFail();

        $this->createClosureBlock($this->facility, '2026-11-02T02:00:00Z', '2026-11-02T04:00:00Z');
        $this->createClosureBlock($this->facility, '2026-11-02T04:00:00Z', '2026-11-02T06:00:00Z');
        $this->createClosureBlock($otherFacility, '2026-11-02T03:00:00Z', '2026-11-02T05:00:00Z');
        $inactiveBlock = $this->createClosureBlock(
            $this->facility,
            '2026-11-03T02:00:00Z',
            '2026-11-03T04:00:00Z',
        );
        $inactiveBlock->update(['active' => false]);
        $this->createClosureBlock($this->facility, '2026-11-03T03:00:00Z', '2026-11-03T05:00:00Z');

        $this->assertDatabaseCount('occupancy_blocks', 5);
    }

    public function test_postgres_connection_preserves_utc_instants_for_timestamptz_columns(): void
    {
        $this->assertSame('UTC', DB::selectOne("SELECT current_setting('TimeZone') AS timezone")->timezone);

        $startsAt = CarbonImmutable::parse('2026-11-12T02:00:00Z');
        $closure = $this->facility->closures()->create([
            'created_by' => $this->user->id,
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->addHour(),
            'reason' => 'UTC timestamp round-trip test',
        ]);

        $this->assertSame(
            $startsAt->toISOString(),
            $closure->fresh()->starts_at->utc()->toISOString(),
        );
    }

    public function test_booking_status_events_cannot_be_updated(): void
    {
        $event = $this->createStatusEvent();

        try {
            DB::table('booking_status_events')->where('id', $event->id)->update(['reason' => 'changed']);
        } catch (QueryException $exception) {
            $this->assertStringContainsString('booking_status_events is append-only', $exception->getMessage());

            return;
        }

        $this->fail('The PostgreSQL append-only trigger should reject status-event updates.');
    }

    public function test_booking_status_events_cannot_be_deleted(): void
    {
        $event = $this->createStatusEvent();

        try {
            DB::table('booking_status_events')->where('id', $event->id)->delete();
        } catch (QueryException $exception) {
            $this->assertStringContainsString('booking_status_events is append-only', $exception->getMessage());

            return;
        }

        $this->fail('The PostgreSQL append-only trigger should reject status-event deletions.');
    }

    private function createStatusEvent(): BookingStatusEvent
    {
        $document = BookingDocument::query()->create([
            'uploaded_by' => $this->user->id,
            'storage_disk' => 'local',
            'storage_path' => 'booking-documents/test.pdf',
            'original_filename' => 'test.pdf',
            'mime' => 'application/pdf',
            'size_bytes' => 10,
            'sha256' => hash('sha256', 'test'),
        ]);
        $booking = Booking::query()->create([
            'ticket_number' => 'PTK-'.now('UTC')->format('Ymd').'-APPEND01',
            'user_id' => $this->user->id,
            'facility_id' => $this->facility->id,
            'title' => 'Append-only test',
            'organizer' => 'Test',
            'pic_name' => 'Test',
            'pic_campus_id' => '140810000001',
            'participants' => 1,
            'starts_at' => now('UTC')->addDay(),
            'ends_at' => now('UTC')->addDay()->addHour(),
            'status' => Booking::STATUS_PENDING,
            'document_id' => $document->id,
            'submitted_at' => now('UTC'),
        ]);

        return $booking->statusEvents()->create([
            'from_status' => null,
            'to_status' => Booking::STATUS_PENDING,
            'actor_user_id' => $this->user->id,
        ]);
    }

    private function createClosureBlock(Facility $facility, string $startsAt, string $endsAt): OccupancyBlock
    {
        $closure = $facility->closures()->create([
            'created_by' => $this->user->id,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'reason' => 'Automated constraint test',
        ]);

        return OccupancyBlock::query()->create([
            'facility_id' => $facility->id,
            'source_type' => OccupancyBlock::SOURCE_CLOSURE,
            'closure_id' => $closure->id,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'active' => true,
        ]);
    }
}
