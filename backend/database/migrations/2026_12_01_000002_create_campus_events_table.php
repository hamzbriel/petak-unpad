<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campus_events', function (Blueprint $table) {
            if (DB::connection()->getDriverName() === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }

            $table->string('title', 150);
            $table->text('description')->nullable();
            $table->foreignUuid('facility_id')->constrained('facilities')->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestampTz('starts_at');
            $table->timestampTz('ends_at');
            $table->timestampTz('cancelled_at')->nullable();
            $table->timestampsTz();

            $table->index(['facility_id', 'starts_at']);
            $table->index(['cancelled_at', 'ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campus_events');
    }
};
