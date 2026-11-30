<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\Facility;
use App\Models\OccupancyBlock;
use App\Models\TicketVerification;
use App\Models\User;
use App\Notifications\BookingStatusNotification;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class BookingLifecycleApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private User $otherUser;

    private Facility $facility;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-29 05:00:00 UTC');
        $this->seed(FacilityCatalogSeeder::class);
        $this->user = User::factory()->create(['is_active' => true]);
        $this->otherUser = User::factory()->create(['is_active' => true]);
        $this->facility = Facility::query()->firstOrFail();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_owner_can_cancel_pending_booking_and_status_event_is_appended(): void
    {
        $booking = $this->createBooking();

        $this->actingAs($this->user)
            ->postJson("/api/v1/bookings/{$booking->id}/cancel", ['reason' => 'Rencana kegiatan berubah.'])
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_CANCELLED)
            ->assertJsonPath('data.can_cancel', false)
            ->assertJsonPath('data.ticket_available', false);

        $this->assertSame(Booking::STATUS_CANCELLED, $booking->fresh()->status);
        $this->assertDatabaseCount('booking_status_events', 2);
        $this->assertDatabaseHas('booking_status_events', [
            'booking_id' => $booking->id,
            'from_status' => Booking::STATUS_PENDING,
            'to_status' => Booking::STATUS_CANCELLED,
            'reason' => 'Rencana kegiatan berubah.',
            'actor_user_id' => $this->user->id,
        ]);
        $this->assertDatabaseCount('occupancy_blocks', 0);
        $this->assertDatabaseCount('notifications', 1);
    }

    public function test_owner_cannot_cancel_another_users_booking_or_cancel_after_start(): void
    {
        $booking = $this->createBooking();

        $this->actingAs($this->otherUser)
            ->postJson("/api/v1/bookings/{$booking->id}/cancel")
            ->assertNotFound();

        Carbon::setTestNow('2026-11-02 02:00:00 UTC');
        $this->actingAs($this->user)
            ->postJson("/api/v1/bookings/{$booking->id}/cancel")
            ->assertConflict()
            ->assertJsonPath('error.code', 'CANCELLATION_WINDOW_CLOSED');

        $this->assertSame(Booking::STATUS_PENDING, $booking->fresh()->status);
        $this->assertDatabaseCount('booking_status_events', 1);
    }

    public function test_approved_booking_cancellation_releases_occupancy_and_revokes_qr(): void
    {
        $booking = $this->createBooking(Booking::STATUS_APPROVED);
        $token = TicketVerification::query()->whereKey($booking->id)->firstOrFail()->token_encrypted;

        $this->actingAs($this->user)
            ->postJson("/api/v1/bookings/{$booking->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.status', Booking::STATUS_CANCELLED);

        $this->assertSame(0, OccupancyBlock::query()->where('booking_id', $booking->id)->where('active', true)->count());
        $this->assertNotNull(TicketVerification::query()->whereKey($booking->id)->firstOrFail()->revoked_at);
        $this->assertDatabaseCount('booking_status_events', 3);

        $this->getJson("/api/v1/public/tickets/verify/{$token}")
            ->assertOk()
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.status', Booking::STATUS_CANCELLED);

        $this->actingAs($this->user)
            ->get("/api/v1/bookings/{$booking->id}/ticket.pdf")
            ->assertConflict()
            ->assertJsonPath('error.code', 'TICKET_NOT_AVAILABLE');
    }

    public function test_cancelled_and_completed_bookings_cannot_be_cancelled_again(): void
    {
        $booking = $this->createBooking(Booking::STATUS_CANCELLED);

        $this->actingAs($this->user)
            ->postJson("/api/v1/bookings/{$booking->id}/cancel")
            ->assertConflict()
            ->assertJsonPath('error.code', 'INVALID_BOOKING_STATE');

        $this->assertDatabaseCount('booking_status_events', 2);
    }

    public function test_approved_owner_can_download_an_inline_private_pdf_ticket(): void
    {
        $booking = $this->createBooking(Booking::STATUS_APPROVED);

        $response = $this->actingAs($this->user)
            ->get("/api/v1/bookings/{$booking->id}/ticket.pdf")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf')
            ->assertHeader('content-disposition', 'inline; filename="'.$booking->ticket_number.'.pdf"')
            ->assertHeader('x-content-type-options', 'nosniff');
        $this->assertEqualsCanonicalizing(
            ['max-age=0', 'no-store', 'private'],
            array_map('trim', explode(',', (string) $response->headers->get('cache-control'))),
        );
        $this->assertStringStartsWith('%PDF', $response->getContent());

        $this->actingAs($this->otherUser)
            ->get("/api/v1/bookings/{$booking->id}/ticket.pdf")
            ->assertNotFound();
    }

    public function test_public_verifier_shows_only_limited_data_for_a_live_ticket(): void
    {
        $booking = $this->createBooking(Booking::STATUS_APPROVED);
        $token = TicketVerification::query()->whereKey($booking->id)->firstOrFail()->token_encrypted;
        Carbon::setTestNow('2026-11-02 03:00:00 UTC');

        $response = $this->getJson("/api/v1/public/tickets/verify/{$token}")
            ->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.status', Booking::STATUS_APPROVED)
            ->assertJsonPath('data.facility_name', $this->facility->name)
            ->assertJsonPath('data.title', $booking->title);

        $this->assertSame(
            ['valid', 'status', 'facility_name', 'title', 'starts_at', 'ends_at'],
            array_keys($response->json('data')),
        );
    }

    public function test_public_verifier_returns_generic_invalid_shape_for_unknown_tokens(): void
    {
        $this->getJson('/api/v1/public/tickets/verify/'.Str::random(64))
            ->assertOk()
            ->assertJsonPath('data.valid', false)
            ->assertJsonPath('data.status', 'INVALID')
            ->assertJsonPath('data.title', null)
            ->assertJsonPath('data.facility_name', null);
    }

    public function test_public_ticket_verifier_is_rate_limited(): void
    {
        $path = '/api/v1/public/tickets/verify/'.Str::random(64);

        for ($request = 0; $request < 30; $request++) {
            $this->getJson($path)->assertOk();
        }

        $this->getJson($path)->assertTooManyRequests();
    }

    public function test_users_can_only_list_and_mark_their_own_notifications_read(): void
    {
        $booking = $this->createBooking();
        $otherBooking = $this->createBookingFor($this->otherUser);
        $this->user->notify(new BookingStatusNotification($booking, 'Pengajuan terkirim.'));
        $this->otherUser->notify(new BookingStatusNotification($otherBooking, 'Pengajuan terkirim.'));
        $otherNotification = $this->otherUser->notifications()->firstOrFail();

        $response = $this->actingAs($this->user)
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.unread_count', 1);

        $notificationId = $response->json('data.0.id');
        $this->actingAs($this->user)
            ->patchJson("/api/v1/notifications/{$notificationId}/read")
            ->assertOk()
            ->assertJsonPath('data.id', $notificationId);
        $this->actingAs($this->user)
            ->patchJson("/api/v1/notifications/{$otherNotification->id}/read")
            ->assertNotFound();

        $this->user->notify(new BookingStatusNotification($booking, 'Pengajuan menunggu verifikasi.'));
        $this->actingAs($this->user)
            ->postJson('/api/v1/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('data.unread_count', 0);

        $this->assertSame(0, $this->user->unreadNotifications()->count());
        $this->assertSame(1, $this->otherUser->unreadNotifications()->count());
        $this->assertSame($otherBooking->id, $otherNotification->data['booking_id']);
    }

    public function test_expired_approved_bookings_are_completed_without_releasing_occupancy(): void
    {
        $booking = $this->createBooking(
            Booking::STATUS_APPROVED,
            '2026-10-29T02:00:00Z',
            '2026-10-29T04:00:00Z',
        );

        $this->artisan('bookings:complete-expired')->assertSuccessful();

        $this->assertSame(Booking::STATUS_COMPLETED, $booking->fresh()->status);
        $this->assertSame(1, OccupancyBlock::query()->where('booking_id', $booking->id)->where('active', true)->count());
        $this->assertDatabaseHas('booking_status_events', [
            'booking_id' => $booking->id,
            'from_status' => Booking::STATUS_APPROVED,
            'to_status' => Booking::STATUS_COMPLETED,
            'actor_user_id' => null,
        ]);
    }

    private function createBooking(
        string $status = Booking::STATUS_PENDING,
        string $startsAt = '2026-11-02T02:00:00Z',
        string $endsAt = '2026-11-02T04:00:00Z',
    ): Booking {
        return $this->createBookingFor($this->user, $status, $startsAt, $endsAt);
    }

    private function createBookingFor(
        User $owner,
        string $status = Booking::STATUS_PENDING,
        string $startsAt = '2026-11-02T02:00:00Z',
        string $endsAt = '2026-11-02T04:00:00Z',
    ): Booking {
        $document = BookingDocument::query()->create([
            'uploaded_by' => $owner->id,
            'storage_disk' => 'local',
            'storage_path' => 'booking-documents/'.Str::uuid().'.pdf',
            'original_filename' => 'proposal.pdf',
            'mime' => 'application/pdf',
            'size_bytes' => 20,
            'sha256' => hash('sha256', 'test'),
        ]);

        $booking = Booking::query()->create([
            'ticket_number' => 'PTK-'.now('UTC')->format('Ymd').'-'.Str::upper(Str::random(8)),
            'user_id' => $owner->id,
            'facility_id' => $this->facility->id,
            'title' => 'Pengujian Siklus Peminjaman',
            'organizer' => 'Tim Penguji',
            'pic_name' => 'Penanggung Jawab',
            'pic_campus_id' => '140810240099',
            'participants' => 5,
            'starts_at' => CarbonImmutable::parse($startsAt),
            'ends_at' => CarbonImmutable::parse($endsAt),
            'status' => Booking::STATUS_PENDING,
            'document_id' => $document->id,
            'submitted_at' => now('UTC'),
        ]);
        $booking->statusEvents()->create([
            'from_status' => null,
            'to_status' => Booking::STATUS_PENDING,
            'actor_user_id' => $owner->id,
            'created_at' => now('UTC'),
        ]);

        if ($status === Booking::STATUS_APPROVED) {
            $booking->update(['status' => Booking::STATUS_APPROVED]);
            $booking->statusEvents()->create([
                'from_status' => Booking::STATUS_PENDING,
                'to_status' => Booking::STATUS_APPROVED,
                'actor_user_id' => null,
                'created_at' => now('UTC'),
            ]);
            OccupancyBlock::query()->create([
                'facility_id' => $this->facility->id,
                'source_type' => OccupancyBlock::SOURCE_BOOKING,
                'booking_id' => $booking->id,
                'starts_at' => $booking->starts_at,
                'ends_at' => $booking->ends_at,
                'active' => true,
            ]);
            $token = Str::random(64);
            TicketVerification::query()->create([
                'booking_id' => $booking->id,
                'token_hash' => hash('sha256', $token),
                'token_encrypted' => $token,
                'issued_at' => now('UTC'),
            ]);
        } elseif ($status === Booking::STATUS_CANCELLED) {
            $booking->update(['status' => Booking::STATUS_CANCELLED]);
            $booking->statusEvents()->create([
                'from_status' => Booking::STATUS_PENDING,
                'to_status' => Booking::STATUS_CANCELLED,
                'actor_user_id' => $owner->id,
                'created_at' => now('UTC'),
            ]);
        }

        return $booking;
    }
}
