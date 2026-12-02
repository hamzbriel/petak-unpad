<?php

namespace Tests\Feature;

use App\Models\Amenity;
use App\Models\Booking;
use App\Models\BookingDocument;
use App\Models\Facility;
use App\Models\FacilityClosure;
use App\Models\Location;
use App\Models\OccupancyBlock;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Support\Str;
use Tests\Concerns\RefreshDatabaseSafely;
use Tests\TestCase;

class FacilityRecommendationsApiTest extends TestCase
{
    use RefreshDatabaseSafely;

    private User $user;

    private Facility $baseFacility;

    private BookingDocument $document;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-29 05:00:00 UTC');
        $this->seed(FacilityCatalogSeeder::class);
        $this->user = User::factory()->create(['is_active' => true, 'role' => User::ROLE_USER]);
        $this->document = BookingDocument::query()->create([
            'uploaded_by' => $this->user->id,
            'storage_disk' => 'local',
            'storage_path' => 'booking-documents/pending-request.pdf',
            'original_filename' => 'proposal.pdf',
            'mime' => 'application/pdf',
            'size_bytes' => 20,
            'sha256' => hash('sha256', 'test'),
        ]);
        $this->baseFacility = Facility::query()->where('opens_at', '07:00:00')->firstOrFail();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_recommendations_require_an_active_authenticated_session(): void
    {
        $this->getJson('/api/v1/recommendations')->assertUnauthorized();

        $this->actingAs($this->user)
            ->getJson($this->recommendationUrl())
            ->assertOk()
            ->assertJsonPath('meta.timezone', 'Asia/Jakarta');
    }

    public function test_only_capacity_fitting_open_facilities_without_conflicting_occupancy_are_returned(): void
    {
        $available = $this->createFacility('Available', 120);
        $tooSmall = $this->createFacility('Too Small', 90);
        $inactive = $this->createFacility('Inactive', 300, ['status' => 'INACTIVE']);
        $unbookable = $this->createFacility('Unbookable', 300, ['bookable' => false]);
        $closed = $this->createFacility('Closed', 300);
        $pendingOnly = $this->createFacility('Pending Only', 120);

        $closure = FacilityClosure::query()->create([
            'facility_id' => $closed->id,
            'created_by' => $this->user->id,
            'starts_at' => CarbonImmutable::parse('2026-11-10T02:00:00Z'),
            'ends_at' => CarbonImmutable::parse('2026-11-10T04:00:00Z'),
            'reason' => 'Pemeliharaan terjadwal.',
        ]);
        OccupancyBlock::query()->create([
            'facility_id' => $closed->id,
            'source_type' => OccupancyBlock::SOURCE_CLOSURE,
            'closure_id' => $closure->id,
            'starts_at' => $closure->starts_at,
            'ends_at' => $closure->ends_at,
            'active' => true,
        ]);

        Booking::query()->create([
            'ticket_number' => 'PTK-'.Str::upper(Str::random(16)),
            'user_id' => $this->user->id,
            'facility_id' => $pendingOnly->id,
            'title' => 'Pengajuan menunggu',
            'organizer' => 'Unit Pengujian',
            'pic_name' => 'Penanggung Jawab',
            'pic_campus_id' => '140810240099',
            'participants' => 80,
            'document_id' => $this->document->id,
            'starts_at' => CarbonImmutable::parse('2026-11-10T02:00:00Z'),
            'ends_at' => CarbonImmutable::parse('2026-11-10T04:00:00Z'),
            'status' => Booking::STATUS_PENDING,
            'submitted_at' => now('UTC'),
        ]);

        $response = $this->actingAs($this->user)
            ->getJson($this->recommendationUrl(['participants' => 100]));
        $response->assertOk();
        $ids = collect($response->json('data'))->pluck('id');
        $pendingRecommendation = collect($response->json('data'))->firstWhere('id', $pendingOnly->id);

        $this->assertContains($available->id, $ids);
        $this->assertContains($pendingOnly->id, $ids);
        $this->assertNotContains($tooSmall->id, $ids);
        $this->assertNotContains($inactive->id, $ids);
        $this->assertNotContains($unbookable->id, $ids);
        $this->assertNotContains($closed->id, $ids);
        $this->assertSame(1, $pendingRecommendation['pending_count']);
    }

    public function test_recommendations_rank_amenities_capacity_and_preferred_location_in_order(): void
    {
        $projector = Amenity::query()->where('key', 'projector')->firstOrFail();
        $preferredLocationId = Location::query()->whereKeyNot($this->baseFacility->location_id)->value('id');
        $preferred = $this->createFacility('Z Preferred', 100, [
            'location_id' => $preferredLocationId,
            'amenity_ids' => [$projector->id],
        ]);
        $sameCapacity = $this->createFacility('A Same Capacity', 100, [
            'amenity_ids' => [$projector->id],
        ]);
        $larger = $this->createFacility('B Larger', 150, [
            'location_id' => $preferredLocationId,
            'amenity_ids' => [$projector->id],
        ]);
        $withoutAmenity = $this->createFacility('A Without Amenity', 120);

        $response = $this->actingAs($this->user)
            ->getJson($this->recommendationUrl([
                'participants' => 100,
                'location_id' => $preferredLocationId,
                'amenity_ids' => [$projector->id],
            ]))
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();
        $positions = array_flip($ids);

        $this->assertLessThan($positions[$sameCapacity->id], $positions[$preferred->id]);
        $this->assertLessThan($positions[$larger->id], $positions[$sameCapacity->id]);
        $this->assertLessThan($positions[$withoutAmenity->id], $positions[$larger->id]);
    }

    public function test_recommendation_schedule_and_participants_are_validated(): void
    {
        $this->actingAs($this->user)
            ->getJson($this->recommendationUrl(['participants' => 0]))
            ->assertUnprocessable()
            ->assertJsonStructure(['error' => ['details' => ['fields' => ['participants']]]]);

        $this->actingAs($this->user)
            ->getJson($this->recommendationUrl([
                'start_at' => '2026-11-10T04:00:00Z',
                'end_at' => '2026-11-10T02:00:00Z',
            ]))
            ->assertUnprocessable()
            ->assertJsonStructure(['error' => ['details' => ['fields' => ['end_at']]]]);

        $this->actingAs($this->user)
            ->getJson($this->recommendationUrl([
                'end_at' => '2026-11-17T02:01:00Z',
            ]))
            ->assertUnprocessable()
            ->assertJsonStructure(['error' => ['details' => ['fields' => ['end_at']]]]);
    }

    public function test_recommendations_accept_multiday_schedules(): void
    {
        $response = $this->actingAs($this->user)
            ->getJson($this->recommendationUrl([
                'end_at' => '2026-11-11T04:00:00Z',
            ]))
            ->assertOk();

        $this->assertContains($this->baseFacility->id, collect($response->json('data'))->pluck('id')->all());

        $sevenDayResponse = $this->getJson($this->recommendationUrl([
            'end_at' => '2026-11-17T02:00:00Z',
        ]))->assertOk();

        $this->assertContains($this->baseFacility->id, collect($sevenDayResponse->json('data'))->pluck('id')->all());
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function recommendationUrl(array $overrides = []): string
    {
        return '/api/v1/recommendations?'.http_build_query(array_merge([
            'participants' => 100,
            'start_at' => '2026-11-10T02:00:00Z',
            'end_at' => '2026-11-10T04:00:00Z',
        ], $overrides));
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createFacility(string $name, int $capacity, array $overrides = []): Facility
    {
        $facility = $this->baseFacility->replicate();
        $facility->name = $name;
        $facility->slug = Str::slug($name).'-'.Str::lower(Str::random(6));
        $facility->capacity = $capacity;
        $facility->location_id = $overrides['location_id'] ?? $this->baseFacility->location_id;
        $facility->status = $overrides['status'] ?? 'ACTIVE';
        $facility->bookable = $overrides['bookable'] ?? true;
        $facility->save();
        $facility->amenities()->sync($overrides['amenity_ids'] ?? []);

        return $facility;
    }
}
