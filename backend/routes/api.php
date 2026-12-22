<?php

use App\Http\Controllers\Api\V1\AdminController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\AvailabilityController;
use App\Http\Controllers\Api\V1\BookingController;
use App\Http\Controllers\Api\V1\BookingLifecycleController;
use App\Http\Controllers\Api\V1\CalendarController;
use App\Http\Controllers\Api\V1\CampusEventController;
use App\Http\Controllers\Api\V1\FacilityController;
use App\Http\Controllers\Api\V1\FacultyController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\LocationController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\RecommendationController;
use App\Http\Controllers\Api\V1\TicketVerificationController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', [HealthController::class, 'index']);
    Route::get('/events', [CampusEventController::class, 'publicIndex'])->middleware('throttle:60,1');
    Route::get('/public/tickets/verify/{opaqueToken}', [TicketVerificationController::class, 'show'])
        ->where('opaqueToken', '[A-Za-z0-9]{64}')
        ->middleware('throttle:30,1');

    Route::middleware('throttle:120,1,catalog')->group(function () {
        Route::get('/locations', [LocationController::class, 'index']);
        Route::get('/faculties', [FacultyController::class, 'index']);
        Route::get('/facilities', [FacilityController::class, 'index']);
        Route::get('/recommendations', [RecommendationController::class, 'index']);
        Route::get('/facilities/{facility}', [FacilityController::class, 'show']);
        Route::get('/facilities/{facility}/availability', [AvailabilityController::class, 'show']);
        Route::get('/calendar', [CalendarController::class, 'index']);
    });

    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout'])->middleware('throttle:10,1');
        Route::post('/bookings', [BookingController::class, 'store'])->middleware('throttle:10,1');
        Route::get('/bookings', [BookingController::class, 'index']);
        Route::get('/bookings/{booking}', [BookingController::class, 'show']);
        Route::get('/bookings/{booking}/document', [BookingController::class, 'document']);
        Route::get('/bookings/{booking}/document/preview', [BookingController::class, 'documentPreview']);
        Route::post('/bookings/{booking}/cancel', [BookingLifecycleController::class, 'cancel'])->middleware('throttle:10,1');
        Route::get('/bookings/{booking}/ticket.pdf', [BookingLifecycleController::class, 'ticketPdf'])->middleware('throttle:20,1');
        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);

        Route::middleware(['role:SARPRAS_ADMIN'])->prefix('admin')->group(function () {
            Route::get('/overview', [AdminController::class, 'overview']);
            Route::get('/events', [CampusEventController::class, 'adminIndex']);
            Route::post('/events', [CampusEventController::class, 'store']);
            Route::post('/events/{event}/cancel', [CampusEventController::class, 'cancel']);
            Route::get('/bookings', [AdminController::class, 'bookings']);
            Route::get('/bookings/{booking}', [AdminController::class, 'show']);
            Route::get('/bookings/{booking}/document', [AdminController::class, 'document']);
            Route::get('/bookings/{booking}/document/preview', [AdminController::class, 'documentPreview']);
            Route::post('/bookings/{booking}/approve', [AdminController::class, 'approve']);
            Route::post('/bookings/{booking}/reject', [AdminController::class, 'reject']);
            Route::get('/closures', [AdminController::class, 'closures']);
            Route::post('/closures', [AdminController::class, 'createClosure']);
            Route::post('/closures/{closure}/cancel', [AdminController::class, 'cancelClosure']);
        });
    });
});
