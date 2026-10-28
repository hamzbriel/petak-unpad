<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('CREATE EXTENSION IF NOT EXISTS pgcrypto;');
        }

        Schema::create('facilities', function (Blueprint $table) {
            if (DB::connection()->getDriverName() === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }

            $table->foreignUuid('location_id')->constrained('locations')->cascadeOnUpdate()->restrictOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('kind');
            $table->text('description')->nullable();
            $table->unsignedInteger('capacity');
            $table->string('condition')->default('BAIK');
            $table->string('status')->default('ACTIVE');
            $table->boolean('bookable')->default(true);
            $table->time('opens_at')->nullable();
            $table->time('closes_at')->nullable();
            $table->unsignedInteger('min_duration_minutes')->default(30);
            $table->unsignedInteger('max_duration_minutes')->default(240);
            $table->unsignedInteger('lead_hours')->default(24);
            $table->unsignedInteger('horizon_days')->default(30);
            $table->timestampsTz();

            $table->index(['location_id', 'status', 'bookable']);
            $table->index('name');
            $table->index('kind');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facilities');
    }
};
