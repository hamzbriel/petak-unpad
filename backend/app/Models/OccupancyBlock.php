<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OccupancyBlock extends Model
{
    use HasUuids;

    public const SOURCE_BOOKING = 'BOOKING';

    public const SOURCE_CLOSURE = 'CLOSURE';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'facility_id',
        'source_type',
        'booking_id',
        'closure_id',
        'starts_at',
        'ends_at',
        'active',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'active' => 'boolean',
        ];
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function closure(): BelongsTo
    {
        return $this->belongsTo(FacilityClosure::class);
    }
}
