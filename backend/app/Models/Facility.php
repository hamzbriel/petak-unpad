<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Facility extends Model
{
    use HasUuids;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'faculty_id',
        'location_id',
        'name',
        'slug',
        'kind',
        'description',
        'capacity',
        'condition',
        'status',
        'bookable',
        'opens_at',
        'closes_at',
        'min_duration_minutes',
        'max_duration_minutes',
        'lead_hours',
        'horizon_days',
    ];

    protected $casts = [
        'capacity' => 'integer',
        'bookable' => 'boolean',
        'min_duration_minutes' => 'integer',
        'max_duration_minutes' => 'integer',
        'lead_hours' => 'integer',
        'horizon_days' => 'integer',
    ];

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function faculty(): BelongsTo
    {
        return $this->belongsTo(Faculty::class);
    }

    public function amenities(): BelongsToMany
    {
        return $this->belongsToMany(Amenity::class, 'facility_amenities')->withTimestamps();
    }

    public function images(): HasMany
    {
        return $this->hasMany(FacilityImage::class)->orderBy('sort_order')->orderBy('created_at');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function occupancyBlocks(): HasMany
    {
        return $this->hasMany(OccupancyBlock::class);
    }

    public function closures(): HasMany
    {
        return $this->hasMany(FacilityClosure::class);
    }
}
