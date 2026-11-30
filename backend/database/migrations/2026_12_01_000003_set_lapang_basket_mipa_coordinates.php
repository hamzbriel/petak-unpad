<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('locations')
            ->where('name', 'Lapang Basket MIPA')
            ->whereNull('latitude')
            ->whereNull('longitude')
            ->update([
                'latitude' => -6.9273167,
                'longitude' => 107.7741898,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        DB::table('locations')
            ->where('name', 'Lapang Basket MIPA')
            ->where('latitude', -6.9273167)
            ->where('longitude', 107.7741898)
            ->update([
                'latitude' => null,
                'longitude' => null,
                'updated_at' => now(),
            ]);
    }
};
