<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\AvailabilityController;
use App\Http\Controllers\Api\V1\BookingController;
use App\Http\Controllers\Api\V1\CalendarController;
use App\Http\Controllers\Api\V1\FacilityController;
use App\Http\Controllers\Api\V1\FacultyController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\LocationController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', [HealthController::class, 'index']);

    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout'])->middleware('throttle:10,1');
        Route::get('/locations', [LocationController::class, 'index']);
        Route::get('/faculties', [FacultyController::class, 'index']);
        Route::get('/facilities', [FacilityController::class, 'index']);
        Route::get('/facilities/{facility}', [FacilityController::class, 'show']);
        Route::get('/facilities/{facility}/availability', [AvailabilityController::class, 'show']);
        Route::get('/calendar', [CalendarController::class, 'index']);
        Route::post('/bookings', [BookingController::class, 'store'])->middleware('throttle:10,1');
        Route::get('/bookings', [BookingController::class, 'index']);
        Route::get('/bookings/{booking}', [BookingController::class, 'show']);
        Route::get('/bookings/{booking}/document', [BookingController::class, 'document']);
    });
});
