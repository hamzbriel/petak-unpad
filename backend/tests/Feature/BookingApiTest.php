<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Facility;
use App\Models\OccupancyBlock;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class BookingApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Facility $facility;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-29 05:00:00 UTC');
        Storage::fake('local');
        $this->seed(FacilityCatalogSeeder::class);
        $this->user = User::factory()->create(['is_active' => true]);
        $this->facility = Facility::query()->where('opens_at', '07:00:00')->firstOrFail();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_authenticated_submission_creates_pending_booking_private_document_and_initial_event(): void
    {
        $response = $this->submitBooking();

        $response->assertCreated()
            ->assertJsonPath('data.status', Booking::STATUS_PENDING)
            ->assertJsonPath('data.facility_id', $this->facility->id)
            ->assertJsonStructure([
                'data' => [
                    'id',
                    'ticket_number',
                    'status',
                    'starts_at',
                    'ends_at',
                    'status_events' => [
                        '*' => ['from_status', 'to_status', 'created_at', 'reason'],
                    ],
                ],
            ]);

        $this->assertMatchesRegularExpression('/^PTK-\d{8}-[A-Z0-9]{8}$/', $response->json('data.ticket_number'));
        $this->assertDatabaseCount('bookings', 1);
        $this->assertDatabaseCount('booking_documents', 1);
        $this->assertDatabaseCount('booking_status_events', 1);
        $this->assertDatabaseCount('notifications', 1);
        $this->assertDatabaseCount('occupancy_blocks', 0);
        Storage::disk('local')->assertExists(Booking::query()->firstOrFail()->document->storage_path);
    }

    public function test_unauthenticated_and_inactive_users_cannot_submit(): void
    {
        $this->post('/api/v1/bookings', $this->bookingData(), [
            'Accept' => 'application/json',
            'Idempotency-Key' => 'unauthenticated-key',
        ])->assertUnauthorized();

        $inactiveUser = User::factory()->create(['is_active' => false]);
        $this->actingAs($inactiveUser)
            ->post('/api/v1/bookings', $this->bookingData(), [
                'Accept' => 'application/json',
                'Idempotency-Key' => 'inactive-user-key',
            ])->assertForbidden();

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_s3_document_upload_retry_and_owner_access_remain_private(): void
    {
        config(['petak.booking_document_disk' => 's3']);
        Storage::fake('s3');

        $created = $this->submitBooking()->assertCreated();
        $this->submitBooking()->assertOk();
        $booking = Booking::query()->with('document')->firstOrFail();
        $this->assertSame('s3', $booking->document->storage_disk);
        Storage::disk('s3')->assertExists($booking->document->storage_path);
        $this->assertCount(1, Storage::disk('s3')->files('booking-documents'));
        $this->assertSame([], Storage::disk('local')->files('booking-documents'));
        $this->assertStringNotContainsString('storage_path', $created->getContent());

        // A later configuration change must not change where existing files are read.
        config(['petak.booking_document_disk' => 'local']);
        $this->get("/api/v1/bookings/{$booking->id}/document")
            ->assertOk()->assertStreamedContent("%PDF-1.4\nValid test PDF");
        $this->get("/api/v1/bookings/{$booking->id}/document/preview")
            ->assertOk()->assertHeader('content-type', 'application/pdf')
            ->assertStreamedContent("%PDF-1.4\nValid test PDF");

        $this->actingAs(User::factory()->create(['is_active' => true]));
        $this->get("/api/v1/bookings/{$booking->id}/document")->assertNotFound();
        $this->get("/api/v1/bookings/{$booking->id}/document/preview")->assertNotFound();
    }

    public function test_failed_booking_transaction_removes_the_uploaded_s3_document(): void
    {
        config(['petak.booking_document_disk' => 's3']);
        Storage::fake('s3');
        $uploadedToS3 = false;
        Booking::creating(static function () use (&$uploadedToS3): void {
            $uploadedToS3 = count(Storage::disk('s3')->files('booking-documents')) === 1;
            throw new \RuntimeException('Simulated database failure');
        });

        try {
            $this->submitBooking()->assertStatus(500);
            $this->assertTrue($uploadedToS3);
            $this->assertSame([], Storage::disk('s3')->files('booking-documents'));
            $this->assertDatabaseCount('bookings', 0);
            $this->assertDatabaseCount('booking_documents', 0);
        } finally {
            Booking::flushEventListeners();
        }
    }

    public function test_failed_s3_upload_does_not_create_a_booking(): void
    {
        config(['petak.booking_document_disk' => 's3']);
        $disk = \Mockery::mock(FilesystemAdapter::class);
        $disk->shouldReceive('putFileAs')->once()->andReturn(false);
        Storage::shouldReceive('disk')->with('s3')->once()->andReturn($disk);

        $this->submitBooking()->assertStatus(500);
        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('booking_documents', 0);
    }

    public function test_booking_rejects_inactive_facility_participant_capacity_and_missing_fields(): void
    {
        $this->facility->update(['status' => 'INACTIVE']);
        $this->submitBooking()->assertUnprocessable();
        $this->facility->update(['status' => 'ACTIVE']);

        $this->assertFieldError($this->submitBooking(['participants' => 0]), 'participants');
        $this->assertFieldError($this->submitBooking(['participants' => $this->facility->capacity + 1]), 'participants');
        $this->assertFieldError($this->submitBooking(['title' => '']), 'title');
    }

    public function test_booking_rejects_invalid_time_duration_lead_horizon_and_operating_hours(): void
    {
        $this->assertFieldError($this->submitBooking(['ends_at' => '2026-11-02T01:00:00Z']), 'ends_at');
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2026-11-02T02:10:00Z',
            'ends_at' => '2026-11-02T04:00:00Z',
        ]), 'starts_at');
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2026-10-28T02:00:00Z',
            'ends_at' => '2026-10-28T04:00:00Z',
        ]), 'starts_at');
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2027-02-10T02:00:00Z',
            'ends_at' => '2027-02-10T04:00:00Z',
        ]), 'starts_at');
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2026-11-02T23:00:00Z',
            'ends_at' => '2026-11-03T01:00:00Z',
        ]), 'starts_at');
    }

    public function test_multiday_booking_must_start_and_finish_during_operating_hours(): void
    {
        $this->facility->update(['opens_at' => '07:00:00', 'closes_at' => '22:00:00']);
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2026-11-02T16:00:00Z',
            'ends_at' => '2026-11-03T02:00:00Z',
        ]), 'starts_at');
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-02T23:00:00Z',
        ]), 'ends_at');
    }

    public function test_booking_accepts_positive_short_and_multiday_durations_up_to_seven_days(): void
    {
        $this->facility->update(['min_duration_minutes' => 60]);
        $this->submitBooking([
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-02T02:01:00Z',
        ], 'short-duration-key')->assertCreated();

        $this->submitBooking([
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-03T02:00:00Z',
        ], 'multiday-duration-key')->assertCreated();

        $this->submitBooking([
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-09T02:00:00Z',
        ], 'seven-days-duration-key')->assertCreated();
    }

    public function test_booking_rejects_durations_longer_than_seven_days(): void
    {
        $this->assertFieldError($this->submitBooking([
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-09T02:01:00Z',
        ]), 'ends_at');
    }

    public function test_booking_still_obeys_a_lower_facility_specific_maximum(): void
    {
        $this->facility->update(['max_duration_minutes' => 30]);

        $this->assertFieldError($this->submitBooking([
            'ends_at' => '2026-11-02T02:31:00Z',
        ]), 'ends_at');
    }

    public function test_multiday_booking_conflicts_with_occupancy_anywhere_in_the_continuous_range(): void
    {
        $closure = $this->facility->closures()->create([
            'created_by' => $this->user->id,
            'starts_at' => '2026-11-04T02:00:00Z',
            'ends_at' => '2026-11-04T04:00:00Z',
            'reason' => 'Pemeliharaan terjadwal.',
        ]);
        OccupancyBlock::query()->create([
            'facility_id' => $this->facility->id,
            'source_type' => OccupancyBlock::SOURCE_CLOSURE,
            'closure_id' => $closure->id,
            'starts_at' => $closure->starts_at,
            'ends_at' => $closure->ends_at,
            'active' => true,
        ]);

        $this->submitBooking([
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-05T02:00:00Z',
        ])->assertConflict()->assertJsonPath('error.code', 'BOOKING_CONFLICT');
    }

    public function test_pdf_is_required_and_invalid_file_signature_is_rejected_without_orphaned_data(): void
    {
        $withoutDocument = $this->bookingData();
        unset($withoutDocument['document']);
        $missingDocumentResponse = $this->actingAs($this->user)->post('/api/v1/bookings', $withoutDocument, [
            'Accept' => 'application/json',
            'Idempotency-Key' => 'missing-document-key',
        ]);
        $this->assertFieldError($missingDocumentResponse, 'document');

        $this->assertFieldError($this->submitBooking([
            'document' => UploadedFile::fake()->createWithContent('proposal.pdf', 'not a pdf file'),
        ]), 'document');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('booking_documents', 0);
        $this->assertSame([], Storage::disk('local')->files('booking-documents'));
    }

    public function test_pdf_over_ten_mib_is_rejected_without_orphaned_data(): void
    {
        $oversizedDocument = UploadedFile::fake()->createWithContent(
            'oversized.pdf',
            "%PDF-1.4\n".str_repeat('x', 10 * 1024 * 1024),
        );

        $this->assertFieldError($this->submitBooking(['document' => $oversizedDocument]), 'document');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('booking_documents', 0);
        $this->assertSame([], Storage::disk('local')->files('booking-documents'));
    }

    public function test_duplicate_submission_is_idempotent_and_payload_mismatch_returns_conflict(): void
    {
        $key = 'same-booking-request-key';
        $first = $this->submitBooking([], $key)->assertCreated();
        $repeat = $this->submitBooking([], $key)->assertOk();

        $this->assertSame($first->json('data.id'), $repeat->json('data.id'));
        $this->assertSame($first->json('data.ticket_number'), $repeat->json('data.ticket_number'));
        $this->assertDatabaseCount('bookings', 1);
        $this->assertDatabaseCount('booking_documents', 1);
        $this->assertSame(1, count(Storage::disk('local')->files('booking-documents')));

        $this->submitBooking(['title' => 'Different activity'], $key)
            ->assertConflict()
            ->assertJsonPath('error.code', 'IDEMPOTENCY_MISMATCH');
        $this->assertDatabaseCount('bookings', 1);
    }

    public function test_booking_data_and_private_document_are_only_visible_to_the_owner(): void
    {
        $created = $this->submitBooking()->assertCreated();
        $bookingId = $created->json('data.id');

        $this->getJson("/api/v1/bookings/{$bookingId}")
            ->assertOk()
            ->assertJsonPath('data.ticket_number', $created->json('data.ticket_number'));
        $this->getJson('/api/v1/bookings')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $bookingId);
        $this->get("/api/v1/bookings/{$bookingId}/document")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->get("/api/v1/bookings/{$bookingId}/document/preview")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf')
            ->assertHeader('content-disposition', 'inline; filename=proposal.pdf')
            ->assertHeader('cache-control', 'max-age=0, no-store, private')
            ->assertStreamedContent("%PDF-1.4\nValid test PDF");

        $otherUser = User::factory()->create(['is_active' => true]);
        $this->actingAs($otherUser)
            ->getJson("/api/v1/bookings/{$bookingId}")
            ->assertNotFound();
        $this->actingAs($otherUser)
            ->get("/api/v1/bookings/{$bookingId}/document")
            ->assertNotFound();
        $this->actingAs($otherUser)
            ->get("/api/v1/bookings/{$bookingId}/document/preview")
            ->assertNotFound();
    }

    public function test_calendar_uses_active_occupancy_only_and_half_open_overlap_boundaries(): void
    {
        $this->facility->closures()->create([
            'created_by' => $this->user->id,
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-02T04:00:00Z',
            'reason' => 'Test closure',
        ]);
        $closure = $this->facility->closures()->firstOrFail();
        OccupancyBlock::query()->create([
            'facility_id' => $this->facility->id,
            'source_type' => OccupancyBlock::SOURCE_CLOSURE,
            'closure_id' => $closure->id,
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-02T04:00:00Z',
            'active' => true,
        ]);
        $this->submitBooking([
            'starts_at' => '2026-11-02T04:00:00Z',
            'ends_at' => '2026-11-02T06:00:00Z',
        ])->assertCreated();

        $this->getJson('/api/v1/facilities/'.$this->facility->id.'/availability?start_at=2026-11-02T00:00:00Z&end_at=2026-11-03T00:00:00Z')
            ->assertOk()
            ->assertJsonPath('data.pending_count', 1)
            ->assertJsonCount(1, 'data.blocked_intervals')
            ->assertJsonPath('data.blocked_intervals.0.type', 'CLOSURE');
        $this->assertDatabaseCount('occupancy_blocks', 1);
    }

    private function submitBooking(array $overrides = [], string $key = 'booking-submit-key'): TestResponse
    {
        return $this->actingAs($this->user)
            ->post('/api/v1/bookings', array_replace($this->bookingData(), $overrides), [
                'Accept' => 'application/json',
                'Idempotency-Key' => $key,
            ]);
    }

    private function assertFieldError(TestResponse $response, string $field): void
    {
        $response->assertUnprocessable()
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonStructure([
                'error' => [
                    'details' => [
                        'fields' => [$field],
                    ],
                ],
            ]);
    }

    private function bookingData(): array
    {
        return [
            'facility_id' => $this->facility->id,
            'title' => 'Workshop UI/UX Dasar',
            'organizer' => 'Himpunan Mahasiswa',
            'pic_name' => 'Penanggung Jawab',
            'pic_campus_id' => '140810240008',
            'participants' => 60,
            'description' => 'Kegiatan pengembangan kompetensi mahasiswa.',
            'starts_at' => '2026-11-02T02:00:00Z',
            'ends_at' => '2026-11-02T04:00:00Z',
            'document' => UploadedFile::fake()->createWithContent('proposal.pdf', "%PDF-1.4\nValid test PDF"),
        ];
    }
}
