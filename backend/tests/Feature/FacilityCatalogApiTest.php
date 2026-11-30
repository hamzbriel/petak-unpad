<?php

namespace Tests\Feature;

use App\Models\Faculty;
use App\Models\User;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FacilityCatalogApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_locations_endpoint_returns_data(): void
    {
        $this->seed(FacilityCatalogSeeder::class);

        $response = $this->actingAs(User::factory()->create(['is_active' => true]))
            ->getJson('/api/v1/locations');

        $response->assertOk()
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'name',
                        'is_active',
                    ],
                ],
            ]);
    }

    public function test_faculties_endpoint_returns_empty_categories_and_catalog_counts(): void
    {
        $this->seed(FacilityCatalogSeeder::class);

        $response = $this->actingAs(User::factory()->create(['is_active' => true]))
            ->getJson('/api/v1/faculties');

        $response->assertOk()
            ->assertJsonCount(18, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'code',
                        'name',
                        'color',
                        'secondary_color',
                        'sort_order',
                        'is_active',
                        'facilities_count',
                    ],
                ],
            ]);

        $this->assertSame(
            4,
            $response->json('data.'.collect($response->json('data'))->search(fn (array $faculty) => $faculty['code'] === 'UMUM').'.facilities_count'),
        );
        $this->assertSame(
            3,
            $response->json('data.'.collect($response->json('data'))->search(fn (array $faculty) => $faculty['code'] === 'FMIPA').'.facilities_count'),
        );
    }

    public function test_facilities_endpoint_returns_catalog_with_metadata(): void
    {
        $this->seed(FacilityCatalogSeeder::class);

        $response = $this->actingAs(User::factory()->create(['is_active' => true]))
            ->getJson('/api/v1/facilities?page=1&per_page=20');

        $response->assertOk()
            ->assertJsonPath('meta.total', 7)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'name',
                        'kind',
                        'capacity',
                        'status',
                        'faculty',
                        'location',
                        'amenities',
                        'images',
                    ],
                ],
                'meta' => [
                    'current_page',
                    'per_page',
                    'total',
                ],
            ]);

        $fmipa = Faculty::query()->where('code', 'FMIPA')->firstOrFail();
        $this->actingAs(User::factory()->create(['is_active' => true]))
            ->getJson('/api/v1/facilities?faculty_id='.$fmipa->id)
            ->assertOk()
            ->assertJsonPath('meta.total', 3);
    }

    public function test_facilities_search_matches_names_and_location_fields_case_insensitively(): void
    {
        $this->seed(FacilityCatalogSeeder::class);
        $user = User::factory()->create(['is_active' => true]);

        $this->actingAs($user)
            ->getJson('/api/v1/facilities?search=bAlE%20sAnTiKa&per_page=100')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.name', 'Auditorium Bale Santika');

        $this->actingAs($user)
            ->getJson('/api/v1/facilities?search=auditorium%20kampus&per_page=100')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.name', 'Auditorium Bale Santika');
    }
}
