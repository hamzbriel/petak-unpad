<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const CATALOG_POLICIES = [
        'auditorium-bale-santika' => [60, 360],
        'auditorium-bale-sawala' => [60, 300],
        'ruang-seminar-fip' => [60, 180],
        'laboratorium-komputer-upt' => [90, 240],
        'gedung-ppbs-a' => [60, 240],
        'lapang-basket-mipa' => [60, 180],
        'gedung-matematika' => [60, 240],
    ];

    public function up(): void
    {
        Schema::table('facilities', function (Blueprint $table): void {
            $table->unsignedInteger('min_duration_minutes')->default(0)->change();
            $table->unsignedInteger('max_duration_minutes')->default(10080)->change();
        });

        foreach (self::CATALOG_POLICIES as $slug => [$previousMinimum, $previousMaximum]) {
            DB::table('facilities')
                ->where('slug', $slug)
                ->where('min_duration_minutes', $previousMinimum)
                ->where('max_duration_minutes', $previousMaximum)
                ->update([
                    'min_duration_minutes' => 0,
                    'max_duration_minutes' => 10080,
                ]);
        }
    }

    public function down(): void
    {
        foreach (self::CATALOG_POLICIES as $slug => [$previousMinimum, $previousMaximum]) {
            DB::table('facilities')
                ->where('slug', $slug)
                ->where('min_duration_minutes', 0)
                ->where('max_duration_minutes', 10080)
                ->update([
                    'min_duration_minutes' => $previousMinimum,
                    'max_duration_minutes' => $previousMaximum,
                ]);
        }

        Schema::table('facilities', function (Blueprint $table): void {
            $table->unsignedInteger('min_duration_minutes')->default(30)->change();
            $table->unsignedInteger('max_duration_minutes')->default(240)->change();
        });
    }
};
