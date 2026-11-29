<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Booking extends Model
{
    use HasUuids;

    public const STATUS_PENDING = 'PENDING';

    public const STATUS_APPROVED = 'APPROVED';

    public const STATUS_REJECTED = 'REJECTED';

    public const STATUS_CANCELLED = 'CANCELLED';

    public const STATUS_COMPLETED = 'COMPLETED';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id',
        'ticket_number',
        'user_id',
        'facility_id',
        'title',
        'organizer',
        'pic_name',
        'pic_campus_id',
        'participants',
        'description',
        'starts_at',
        'ends_at',
        'status',
        'document_id',
        'idempotency_key',
        'request_fingerprint',
        'submitted_at',
        'reviewed_by',
        'reviewed_at',
        'rejection_reason',
    ];

    protected $hidden = [
        'idempotency_key',
        'request_fingerprint',
        'document_id',
    ];

    protected function casts(): array
    {
        return [
            'participants' => 'integer',
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'submitted_at' => 'immutable_datetime',
            'reviewed_at' => 'immutable_datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function document(): BelongsTo
    {
        return $this->belongsTo(BookingDocument::class, 'document_id');
    }

    public function statusEvents(): HasMany
    {
        return $this->hasMany(BookingStatusEvent::class)->orderBy('created_at')->orderBy('id');
    }
}
