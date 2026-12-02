<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\Facility;
use App\Models\FacilityClosure;
use App\Models\OccupancyBlock;
use App\Models\TicketVerification;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\Concerns\RefreshDatabaseSafely;
use Tests\TestCase;

class AdminReviewApiTest extends TestCase
{
    use RefreshDatabaseSafely;

    private User $admin;

    private User $otherAdmin;

    private User $requester;

    private Facility $facility;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-29 05:00:00 UTC');
        $this->seed(FacilityCatalogSeeder::class);
        Storage::fake('local');

        $this->facility = Facility::query()->where('opens_at', '07:00:00')->firstOrFail();
        $this->requester = User::factory()->create(['is_active' => true, 'role' => User::ROLE_USER]);
        $this->admin = User::factory()->create(['is_active' => true, 'role' => User::ROLE_SARPRAS_ADMIN]);
        $this->otherAdmin = User::factory()->create(['is_active' => true, 'role' => User::ROLE_SARPRAS_ADMIN]);
        $this->admin->administeredFacilities()->attach($this->facility->id);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_regular_user_is_forbidden_from_admin_review_api(): void
    {
        $this->actingAs($this->requester)
            ->getJson('/api/v1/admin/bookings')
            ->assertForbidden();
    }

    public function test_scoped_admin_can_read_and_approve_an_s3_document(): void
    {
        Storage::fake('s3');
        $booking = $this->createPendingBooking();
        $document = $booking->document;
        Storage::disk('s3')->put($document->storage_path, "%PDF-1.4\nCloud proposal");
        Storage::disk('local')->delete($document->storage_path);
        $document->update(['storage_disk' => 's3']);

        $this->actingAs($this->admin);
        $this->get("/api/v1/admin/bookings/{$booking->id}/document")
            ->assertOk()->assertStreamedContent("%PDF-1.4\nCloud proposal");
        $this->get("/api/v1/admin/bookings/{$booking->id}/document/preview")
            ->assertOk()->assertHeader('content-disposition', 'inline; filename=proposal.pdf')
            ->assertStreamedContent("%PDF-1.4\nCloud proposal");
        $this->postJson("/api/v1/admin/bookings/{$booking->id}/approve")
            ->assertOk()->assertJsonPath('data.status', Booking::STATUS_APPROVED);

        $this->actingAs($this->otherAdmin);
        $this->get("/api/v1/admin/bookings/{$booking->id}/document")->assertNotFound();
        $this->get("/api/v1/admin/bookings/{$booking->id}/document/preview")->assertNotFound();
    }

    public function test_admin_queue_and_detail_are_limited_to_assigned_facilities(): void
    {
        $visible = $this->createPendingBooking();
        $outsideFacility = Facility::query()->whereKeyNot($this->facility->id)->firstOrFail();
        $outside = $this->createPendingBooking($outsideFacility);

        $this->actingAs($this->admin)
            ->getJson('/api/v1/admin/bookings')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $visible->id);

        $this->actingAs($this->admin)
            ->getJson("/api/v1/admin/bookings/{$visible->id}")
            ->assertOk();

        $this->actingAs($this->admin)
            ->getJson("/api/v1/admin/bookings/{$outside->id}")
            ->assertNotFound();
    }

    public function test_admin_overview_counts_only_bookings_and_closures_within_facility_scope(): void
    {
        $this->createPendingBooking();
        $approved = $this->createPendingBooking();
        $approved->update(['status' => Booking::STATUS_APPROVED]);
        $rejected = $this->createPendingBooking();
        $rejected->update(['status' => Booking::STATUS_REJECTED]);

        $outsideFacility = Facility::query()->whereKeyNot($this->facility->id)->firstOrFail();
        $outside = $this->createPendingBooking($outsideFacility);
        $outside->update(['status' => Booking::STATUS_APPROVED]);

        FacilityClosure::query()->create([
            'facility_id' => $this->facility->id,
            'created_by' => $this->admin->id,
            'starts_at' => CarbonImmutable::parse('2026-11-10T02:00:00Z'),
            'ends_at' => CarbonImmutable::parse('2026-11-10T04:00:00Z'),
            'reason' => 'Penutupan yang menjadi kewenangan admin.',
        ]);
        FacilityClosure::query()->create([
            'facility_id' => $outsideFacility->id,
            'created_by' => $this->otherAdmin->id,
            'starts_at' => CarbonImmutable::parse('2026-11-10T02:00:00Z'),
            'ends_at' => CarbonImmutable::parse('2026-11-10T04:00:00Z'),
            'reason' => 'Penutupan di luar cakupan admin.',
        ]);

        $this->actingAs($this->admin)
            ->getJson('/api/v1/admin/overview')
            ->assertOk()
            ->assertJsonPath('data.pending', 1)
            ->assertJsonPath('data.approved', 1)
            ->assertJsonPath('data.rejected', 1)
            ->assertJsonPath('data.active_closures', 1);
    }

    public function test_admin_document_preview_is_inline_and_respects_facility_scope(): void
    {
        $booking = $this->createPendingBooking();

        $this->actingAs($this->admin)
            ->get("/api/v1/admin/bookings/{$booking->id}/document/preview")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf')
            ->assertHeader('content-disposition', 'inline; filename=proposal.pdf')
            ->assertStreamedContent("%PDF-1.4\nTest");

        $outsideFacility = Facility::query()->whereKeyNot($this->facility->id)->firstOrFail();
        $outsideBooking = $this->createPendingBooking($outsideFacility);
        $this->actingAs($this->admin)
            ->get("/api/v1/admin/bookings/{$outsideBooking->id}/document/preview")
            ->assertNotFound();
    }

    public function test_valid_pending_booking_can_be_rejected_with_reason_and_audit_event(): void
    {
        $booking = $this->createPendingBooking();

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/reject", [
                'reason' => 'Dokumen pendukung belum lengkap untuk ditinjau.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_REJECTED)
            ->assertJsonPath('data.rejection_reason', 'Dokumen pendukung belum lengkap untuk ditinjau.');

        $booking->refresh();
        $this->assertSame(Booking::STATUS_REJECTED, $booking->status);
        $this->assertSame($this->admin->id, $booking->reviewed_by);
        $this->assertDatabaseCount('booking_status_events', 2);
        $this->assertDatabaseHas('audit_logs', [
            'actor_user_id' => $this->admin->id,
            'action' => 'BOOKING_REJECTED',
            'subject_type' => 'BOOKING',
            'subject_id' => $booking->id,
        ]);
    }

    public function test_rejection_requires_valid_reason_and_repeated_decision_is_conflict(): void
    {
        $booking = $this->createPendingBooking();

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/reject", ['reason' => 'pendek'])
            ->assertUnprocessable();

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/reject", [
                'reason' => 'Alasan penolakan yang cukup jelas dan valid.',
            ])
            ->assertOk();

        $this->actingAs($this->otherAdmin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/approve")
            ->assertForbidden();

        $this->admin->administeredFacilities()->syncWithoutDetaching([$booking->facility_id]);
        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/approve")
            ->assertConflict()
            ->assertJsonPath('error.code', 'INVALID_BOOKING_STATE');
    }

    public function test_valid_pending_booking_is_approved_with_occupancy_ticket_status_and_audit(): void
    {
        $booking = $this->createPendingBooking();

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_APPROVED);

        $booking->refresh();
        $this->assertSame(Booking::STATUS_APPROVED, $booking->status);
        $this->assertSame($this->admin->id, $booking->reviewed_by);
        $this->assertDatabaseCount('occupancy_blocks', 1);
        $this->assertDatabaseCount('ticket_verifications', 1);
        $ticket = TicketVerification::query()->whereKey($booking->id)->firstOrFail();
        $this->assertSame(64, strlen($ticket->token_encrypted));
        $this->assertNotSame($ticket->token_hash, $ticket->token_encrypted);
        $this->assertDatabaseCount('booking_status_events', 2);
        $this->assertDatabaseCount('notifications', 1);
        $this->assertDatabaseHas('audit_logs', [
            'actor_user_id' => $this->admin->id,
            'action' => 'BOOKING_APPROVED',
            'subject_type' => 'BOOKING',
            'subject_id' => $booking->id,
        ]);
    }

    public function test_approval_conflicts_with_existing_approved_booking_or_closure(): void
    {
        $booking = $this->createPendingBooking();
        FacilityClosure::query()->create([
            'facility_id' => $this->facility->id,
            'created_by' => $this->admin->id,
            'starts_at' => $booking->starts_at,
            'ends_at' => $booking->ends_at,
            'reason' => 'Pemeliharaan gedung selama interval ini.',
        ]);
        $closure = FacilityClosure::query()->latest('id')->firstOrFail();
        OccupancyBlock::query()->create([
            'facility_id' => $this->facility->id,
            'source_type' => OccupancyBlock::SOURCE_CLOSURE,
            'closure_id' => $closure->id,
            'starts_at' => $booking->starts_at,
            'ends_at' => $booking->ends_at,
            'active' => true,
        ]);

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/bookings/{$booking->id}/approve")
            ->assertConflict()
            ->assertJsonPath('error.code', 'BOOKING_CONFLICT');

        $this->assertDatabaseCount('occupancy_blocks', 1);
        $this->assertDatabaseCount('ticket_verifications', 0);
    }

    public function test_closure_creation_and_cancellation_are_scoped_and_audited(): void
    {
        $startsAt = '2026-11-10T02:00:00Z';
        $endsAt = '2026-11-10T04:00:00Z';

        $response = $this->actingAs($this->admin)
            ->postJson('/api/v1/admin/closures', [
                'facility_id' => $this->facility->id,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'reason' => 'Penutupan untuk perawatan rutin gedung.',
            ])
            ->assertCreated();

        $closureId = $response->json('data.id');
        $this->assertDatabaseCount('occupancy_blocks', 1);
        $this->assertDatabaseHas('audit_logs', [
            'actor_user_id' => $this->admin->id,
            'action' => 'CLOSURE_CREATED',
            'subject_type' => 'FACILITY_CLOSURE',
            'subject_id' => $closureId,
        ]);

        $this->actingAs($this->admin)
            ->postJson("/api/v1/admin/closures/{$closureId}/cancel")
            ->assertOk();

        $this->assertSame(0, (int) OccupancyBlock::query()->where('closure_id', $closureId)->where('active', true)->count());
    }

    private function createPendingBooking(?Facility $facility = null): Booking
    {
        $target = $facility ?? $this->facility;
        $path = 'booking-documents/test-'.Str::uuid().'.pdf';
        Storage::disk('local')->put($path, "%PDF-1.4\nTest");

        $document = BookingDocument::query()->create([
            'uploaded_by' => $this->requester->id,
            'storage_disk' => 'local',
            'storage_path' => $path,
            'original_filename' => 'proposal.pdf',
            'mime' => 'application/pdf',
            'size_bytes' => 20,
            'sha256' => hash('sha256', 'test'),
        ]);

        $booking = Booking::query()->create([
            'ticket_number' => 'PTK-20261129-'.Str::upper(Str::random(8)),
            'user_id' => $this->requester->id,
            'facility_id' => $target->id,
            'title' => 'Kegiatan Pengujian Sprint 5',
            'organizer' => 'Himpunan Penguji',
            'pic_name' => 'Penanggung Jawab',
            'pic_campus_id' => '140810240099',
            'participants' => 30,
            'description' => 'Pengajuan untuk pengujian alur review admin.',
            'starts_at' => CarbonImmutable::parse('2026-11-10T02:00:00Z'),
            'ends_at' => CarbonImmutable::parse('2026-11-10T04:00:00Z'),
            'status' => Booking::STATUS_PENDING,
            'document_id' => $document->id,
            'submitted_at' => now('UTC'),
        ]);
        $booking->statusEvents()->create([
            'from_status' => null,
            'to_status' => Booking::STATUS_PENDING,
            'actor_user_id' => $this->requester->id,
            'reason' => null,
            'created_at' => now('UTC'),
        ]);

        return $booking;
    }
}
