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
            DB::statement('CREATE EXTENSION IF NOT EXISTS btree_gist');
        }

        Schema::create('occupancy_blocks', function (Blueprint $table) {
            if (DB::connection()->getDriverName() === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }

            $table->foreignUuid('facility_id')->constrained('facilities')->restrictOnDelete();
            $table->string('source_type', 16);
            $table->foreignUuid('booking_id')->nullable()->unique()->constrained('bookings')->restrictOnDelete();
            $table->foreignUuid('closure_id')->nullable()->unique()->constrained('facility_closures')->restrictOnDelete();
            $table->timestampTz('starts_at');
            $table->timestampTz('ends_at');
            $table->boolean('active')->default(true);
            $table->timestampsTz();

            $table->index(['facility_id', 'active', 'starts_at']);
        });

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement(
                "ALTER TABLE occupancy_blocks
                ADD COLUMN slot tstzrange
                GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED"
            );
            DB::statement(
                'ALTER TABLE occupancy_blocks
                ADD CONSTRAINT occupancy_blocks_no_overlap
                EXCLUDE USING gist (facility_id WITH =, slot WITH &&)
                WHERE (active)'
            );
            DB::statement(
                'ALTER TABLE occupancy_blocks
                ADD CONSTRAINT occupancy_blocks_interval_valid
                CHECK (starts_at < ends_at)'
            );
            DB::statement(
                "ALTER TABLE occupancy_blocks
                ADD CONSTRAINT occupancy_blocks_source_valid
                CHECK (
                    (source_type = 'BOOKING' AND booking_id IS NOT NULL AND closure_id IS NULL)
                    OR (source_type = 'CLOSURE' AND closure_id IS NOT NULL AND booking_id IS NULL)
                )"
            );
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('occupancy_blocks');
    }
};
