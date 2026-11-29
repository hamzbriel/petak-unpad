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

        Schema::create('faculties', function (Blueprint $table) {
            if (DB::connection()->getDriverName() === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }

            $table->string('code')->unique();
            $table->string('name');
            $table->string('color', 7);
            $table->unsignedSmallInteger('sort_order');
            $table->boolean('is_active')->default(true);
            $table->timestampsTz();
        });

        Schema::table('facilities', function (Blueprint $table) {
            $table->foreignUuid('faculty_id')
                ->nullable()
                ->after('location_id')
                ->constrained('faculties')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
            $table->index(['faculty_id', 'status', 'bookable']);
        });
    }

    public function down(): void
    {
        Schema::table('facilities', function (Blueprint $table) {
            $table->dropForeign(['faculty_id']);
            $table->dropIndex(['faculty_id', 'status', 'bookable']);
            $table->dropColumn('faculty_id');
        });

        Schema::dropIfExists('faculties');
    }
};
