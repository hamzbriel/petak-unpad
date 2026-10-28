<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facility_amenities', function (Blueprint $table) {
            $table->foreignUuid('facility_id')->constrained('facilities')->cascadeOnDelete();
            $table->foreignUuid('amenity_id')->constrained('amenities')->cascadeOnDelete();
            $table->timestampsTz();

            $table->primary(['facility_id', 'amenity_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('facility_amenities');
    }
};
