<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            if (DB::connection()->getDriverName() === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }

            $table->string('ticket_number')->unique();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->foreignUuid('facility_id')->constrained('facilities')->restrictOnDelete();
            $table->string('title', 150);
            $table->string('organizer', 150);
            $table->string('pic_name', 150);
            $table->string('pic_campus_id', 32);
            $table->unsignedInteger('participants');
            $table->text('description')->nullable();
            $table->timestampTz('starts_at');
            $table->timestampTz('ends_at');
            $table->string('status', 16)->default('PENDING');
            $table->foreignUuid('document_id')->constrained('booking_documents')->restrictOnDelete();
            $table->string('idempotency_key', 128)->nullable();
            $table->char('request_fingerprint', 64)->nullable();
            $table->timestampTz('submitted_at');
            $table->timestampsTz();

            $table->index(['user_id', 'created_at']);
            $table->index(['facility_id', 'starts_at']);
            $table->index(['status', 'created_at']);
            $table->unique(['user_id', 'idempotency_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
