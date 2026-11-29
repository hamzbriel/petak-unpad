<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TicketVerification extends Model
{
    protected $primaryKey = 'booking_id';

    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $fillable = [
        'booking_id',
        'token_hash',
        'issued_at',
        'revoked_at',
    ];

    protected function casts(): array
    {
        return [
            'issued_at' => 'immutable_datetime',
            'revoked_at' => 'immutable_datetime',
        ];
    }
}
