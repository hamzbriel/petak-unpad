<?php

namespace Database\Seeders;

use App\Models\Amenity;
use App\Models\Facility;
use App\Models\FacilityImage;
use App\Models\Faculty;
use App\Models\Location;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class FacilityCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $facultyDefinitions = [
            ['code' => 'UMUM', 'name' => 'Umum', 'color' => '#FDB913', 'secondary_color' => '#000000', 'sort_order' => 1],
            ['code' => 'FAPERTA', 'name' => 'Faperta', 'color' => '#FFFFFF', 'secondary_color' => '#005826', 'sort_order' => 2],
            ['code' => 'FAPET', 'name' => 'Fapet', 'color' => '#BB8740', 'secondary_color' => '#BB8740', 'sort_order' => 3],
            ['code' => 'FAPSI', 'name' => 'Fapsi', 'color' => '#6F4286', 'secondary_color' => '#6F4286', 'sort_order' => 4],
            ['code' => 'FEB', 'name' => 'FEB', 'color' => '#FFF200', 'secondary_color' => '#FFF200', 'sort_order' => 5],
            ['code' => 'FF', 'name' => 'FF', 'color' => '#7B7925', 'secondary_color' => '#42BEE8', 'sort_order' => 6],
            ['code' => 'FH', 'name' => 'FH', 'color' => '#ED1C25', 'secondary_color' => '#ED1C25', 'sort_order' => 7],
            ['code' => 'FIB', 'name' => 'FIB', 'color' => '#B2D4CD', 'secondary_color' => '#B2D4CD', 'sort_order' => 8],
            ['code' => 'FIKOM', 'name' => 'Fikom', 'color' => '#00A66D', 'secondary_color' => '#FFF200', 'sort_order' => 9],
            ['code' => 'FISIP', 'name' => 'FISIP', 'color' => '#25247B', 'secondary_color' => '#25247B', 'sort_order' => 10],
            ['code' => 'FK', 'name' => 'FK', 'color' => '#005826', 'secondary_color' => '#005826', 'sort_order' => 11],
            ['code' => 'FKEP', 'name' => 'FKep', 'color' => '#AAC9C3', 'secondary_color' => '#282781', 'sort_order' => 12],
            ['code' => 'FKG', 'name' => 'FKG', 'color' => '#BE639C', 'secondary_color' => '#BE639C', 'sort_order' => 13],
            ['code' => 'FMIPA', 'name' => 'FMIPA', 'color' => '#00B26B', 'secondary_color' => '#ED1C25', 'sort_order' => 14],
            ['code' => 'FPIK', 'name' => 'FPIK', 'color' => '#007DC5', 'secondary_color' => '#005826', 'sort_order' => 15],
            ['code' => 'FTG', 'name' => 'FTG', 'color' => '#F8931D', 'secondary_color' => '#25247B', 'sort_order' => 16],
            ['code' => 'FTIP', 'name' => 'FTIP', 'color' => '#ED1C25', 'secondary_color' => '#005826', 'sort_order' => 17],
            ['code' => 'VOKASI', 'name' => 'Vokasi', 'color' => '#1281AE', 'secondary_color' => '#1281AE', 'sort_order' => 18],
        ];

        $facultyMap = [];
        foreach ($facultyDefinitions as $definition) {
            $faculty = Faculty::query()->updateOrCreate(
                ['code' => $definition['code']],
                $definition,
            );
            $facultyMap[$definition['code']] = $faculty->id;
        }

        $locations = [
            [
                'name' => 'Gedung Rektorat',
                'building' => 'Gedung Rektorat',
                'address' => 'Jl. Dipatiukur, Bandung',
                'latitude' => null,
                'longitude' => null,
                'is_active' => true,
            ],
            [
                'name' => 'Perpustakaan Pusat',
                'building' => 'Perpustakaan Pusat',
                'address' => 'Area kampus Universitas Padjadjaran, Jatinangor',
                'latitude' => null,
                'longitude' => null,
                'is_active' => true,
            ],
            [
                'name' => 'Graha Widya',
                'building' => 'Graha Widya',
                'address' => 'Sisi utara kampus Universitas Padjadjaran',
                'latitude' => null,
                'longitude' => null,
                'is_active' => true,
            ],
            [
                'name' => 'Auditorium Kampus',
                'building' => 'Auditorium Kampus',
                'address' => 'Area pusat kegiatan akademik dan mahasiswa',
                'latitude' => null,
                'longitude' => null,
                'is_active' => true,
            ],
            [
                'name' => 'Gedung PPBS A',
                'building' => 'Gedung PPBS A',
                'address' => 'Kawasan FMIPA Universitas Padjadjaran, Jatinangor',
                'latitude' => null,
                'longitude' => null,
                'is_active' => true,
            ],
            [
                'name' => 'Lapang Basket MIPA',
                'building' => 'Lapang Basket MIPA',
                'address' => 'Kawasan FMIPA Universitas Padjadjaran, Jatinangor',
                'latitude' => -6.9273167,
                'longitude' => 107.7741898,
                'is_active' => true,
            ],
            [
                'name' => 'Gedung Matematika',
                'building' => 'Gedung Matematika',
                'address' => 'Kawasan FMIPA Universitas Padjadjaran, Jatinangor',
                'latitude' => null,
                'longitude' => null,
                'is_active' => true,
            ],
        ];

        $locationMap = [];
        foreach ($locations as $location) {
            $record = Location::query()->firstOrCreate([
                'name' => $location['name'],
            ], $location);

            $locationMap[$location['name']] = $record->id ?? Location::query()->where('name', $location['name'])->value('id');
        }

        $amenities = [
            ['key' => 'ac', 'label' => 'AC'],
            ['key' => 'projector', 'label' => 'Projector'],
            ['key' => 'wifi', 'label' => 'Wi-Fi'],
            ['key' => 'sound_system', 'label' => 'Sound System'],
            ['key' => 'whiteboard', 'label' => 'Papan Tulis'],
            ['key' => 'parking', 'label' => 'Parkir'],
        ];

        $amenityMap = [];
        foreach ($amenities as $amenity) {
            $record = Amenity::query()->firstOrCreate([
                'key' => $amenity['key'],
            ], $amenity);

            $amenityMap[$amenity['key']] = $record;
        }

        $facilityTemplates = [
            [
                'name' => 'Auditorium Bale Santika',
                'slug' => 'auditorium-bale-santika',
                'kind' => 'Auditorium',
                'description' => 'Auditorium utama untuk seminar, konferensi, dan acara kampus berskala besar.',
                'capacity' => 350,
                'condition' => 'BAIK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '07:00:00',
                'closes_at' => '22:00:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 24,
                'horizon_days' => 90,
                'location_name' => 'Auditorium Kampus',
                'amenity_keys' => ['ac', 'projector', 'wifi', 'sound_system', 'whiteboard'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'UMUM',
            ],
            [
                'name' => 'Auditorium Bale Sawala',
                'slug' => 'auditorium-bale-sawala',
                'kind' => 'Auditorium',
                'description' => 'Ruang serbaguna untuk seminar, workshop, dan acara publik dengan area penonton yang nyaman.',
                'capacity' => 220,
                'condition' => 'BAIK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '08:00:00',
                'closes_at' => '21:00:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 24,
                'horizon_days' => 60,
                'location_name' => 'Graha Widya',
                'amenity_keys' => ['ac', 'projector', 'wifi', 'sound_system'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'UMUM',
            ],
            [
                'name' => 'Ruang Seminar FIP',
                'slug' => 'ruang-seminar-fip',
                'kind' => 'Seminar Room',
                'description' => 'Ruang seminar untuk diskusi, workshop, dan pertemuan internal dosen maupun mahasiswa.',
                'capacity' => 90,
                'condition' => 'BAIK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '07:30:00',
                'closes_at' => '21:30:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 12,
                'horizon_days' => 45,
                'location_name' => 'Gedung Rektorat',
                'amenity_keys' => ['ac', 'projector', 'wifi', 'whiteboard'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'UMUM',
            ],
            [
                'name' => 'Laboratorium Komputer UPT',
                'slug' => 'laboratorium-komputer-upt',
                'kind' => 'Laboratorium',
                'description' => 'Laboratorium komputer untuk sesi praktik, kelas digital, dan pelatihan teknis.',
                'capacity' => 45,
                'condition' => 'LAYAK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '08:00:00',
                'closes_at' => '17:00:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 24,
                'horizon_days' => 30,
                'location_name' => 'Perpustakaan Pusat',
                'amenity_keys' => ['ac', 'wifi', 'whiteboard', 'parking'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'UMUM',
            ],
            [
                'name' => 'Gedung PPBS A',
                'slug' => 'gedung-ppbs-a',
                'kind' => 'Gedung',
                'description' => 'Gedung pembelajaran dan kegiatan akademik FMIPA.',
                'capacity' => 120,
                'condition' => 'BAIK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '07:00:00',
                'closes_at' => '21:00:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 24,
                'horizon_days' => 30,
                'location_name' => 'Gedung PPBS A',
                'amenity_keys' => ['wifi', 'whiteboard', 'parking'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'FMIPA',
            ],
            [
                'name' => 'Lapang Basket MIPA',
                'slug' => 'lapang-basket-mipa',
                'kind' => 'Lapangan',
                'description' => 'Lapangan basket untuk kegiatan olahraga dan kemahasiswaan FMIPA.',
                'capacity' => 30,
                'condition' => 'BAIK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '07:00:00',
                'closes_at' => '18:00:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 12,
                'horizon_days' => 30,
                'location_name' => 'Lapang Basket MIPA',
                'amenity_keys' => ['parking'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'FMIPA',
            ],
            [
                'name' => 'Gedung Matematika',
                'slug' => 'gedung-matematika',
                'kind' => 'Gedung',
                'description' => 'Gedung kegiatan akademik dan pertemuan Departemen Matematika.',
                'capacity' => 100,
                'condition' => 'BAIK',
                'status' => 'ACTIVE',
                'bookable' => true,
                'opens_at' => '07:00:00',
                'closes_at' => '21:00:00',
                'min_duration_minutes' => 0,
                'max_duration_minutes' => 10080,
                'lead_hours' => 24,
                'horizon_days' => 30,
                'location_name' => 'Gedung Matematika',
                'amenity_keys' => ['wifi', 'whiteboard', 'parking'],
                'image_name' => 'auditorium-bale-santika.png',
                'faculty_code' => 'FMIPA',
            ],
        ];

        foreach ($facilityTemplates as $template) {
            $locationId = $locationMap[$template['location_name']] ?? Location::query()->where('name', $template['location_name'])->value('id');
            if (! $locationId) {
                throw new \RuntimeException('Location not found for facility: '.$template['name']);
            }

            $facility = Facility::query()->firstOrCreate([
                'slug' => $template['slug'],
            ], [
                'id' => (string) Str::uuid(),
                'faculty_id' => $facultyMap[$template['faculty_code']],
                'location_id' => $locationId,
                'name' => $template['name'],
                'slug' => $template['slug'],
                'kind' => $template['kind'],
                'description' => $template['description'],
                'capacity' => $template['capacity'],
                'condition' => $template['condition'],
                'status' => $template['status'],
                'bookable' => $template['bookable'],
                'opens_at' => $template['opens_at'],
                'closes_at' => $template['closes_at'],
                'min_duration_minutes' => $template['min_duration_minutes'],
                'max_duration_minutes' => $template['max_duration_minutes'],
                'lead_hours' => $template['lead_hours'],
                'horizon_days' => $template['horizon_days'],
            ]);
            $facility->update(['faculty_id' => $facultyMap[$template['faculty_code']]]);

            $facility->amenities()->syncWithoutDetaching(
                collect($template['amenity_keys'])->map(fn ($key) => $amenityMap[$key]->id)->all(),
            );

            $sourceImage = base_path('../frontend/src/assets/figma/auditorium-bale-santika.png');
            $targetDirectory = public_path('images/facilities');
            if (! is_dir($targetDirectory)) {
                mkdir($targetDirectory, 0777, true);
            }

            $targetImagePath = $targetDirectory.DIRECTORY_SEPARATOR.$template['image_name'];
            if (! file_exists($targetImagePath) && file_exists($sourceImage)) {
                copy($sourceImage, $targetImagePath);
            }

            FacilityImage::query()->firstOrCreate([
                'facility_id' => $facility->id,
                'path' => '/images/facilities/'.$template['image_name'],
            ], [
                'facility_id' => $facility->id,
                'path' => '/images/facilities/'.$template['image_name'],
                'alt_text' => $facility->name,
                'sort_order' => 1,
                'is_primary' => true,
            ]);
        }

        DB::statement('SELECT 1');
    }
}
