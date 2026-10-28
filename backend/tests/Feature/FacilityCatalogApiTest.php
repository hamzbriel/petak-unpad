<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FacilityCatalogApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_locations_endpoint_returns_data(): void
    {
        $this->seed(\Database\Seeders\FacilityCatalogSeeder::class);

        $response = $this->getJson('/api/v1/locations');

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

    public function test_facilities_endpoint_returns_catalog_with_metadata(): void
    {
        $this->seed(\Database\Seeders\FacilityCatalogSeeder::class);

        $response = $this->getJson('/api/v1/facilities?page=1&per_page=20');

        $response->assertOk()
            ->assertJsonPath('meta.total', 4)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'name',
                        'kind',
                        'capacity',
                        'status',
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
    }
}
