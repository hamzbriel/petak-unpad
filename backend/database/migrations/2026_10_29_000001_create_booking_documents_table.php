<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('booking_documents', function (Blueprint $table) {
            if (DB::connection()->getDriverName() === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }

            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('storage_disk', 64);
            $table->string('storage_path')->unique();
            $table->string('original_filename');
            $table->string('mime', 127);
            $table->unsignedBigInteger('size_bytes');
            $table->char('sha256', 64);
            $table->timestampsTz();

            $table->index(['uploaded_by', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('booking_documents');
    }
};
