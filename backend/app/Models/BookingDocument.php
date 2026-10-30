<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class BookingDocument extends Model
{
    use HasUuids;

    protected $keyType = 'string';

    public $incrementing = false;

    protected $hidden = [
        'storage_disk',
        'storage_path',
        'sha256',
    ];

    protected $fillable = [
        'id',
        'uploaded_by',
        'storage_disk',
        'storage_path',
        'original_filename',
        'mime',
        'size_bytes',
        'sha256',
    ];

    protected function casts(): array
    {
        return [
            'size_bytes' => 'integer',
        ];
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function booking(): HasOne
    {
        return $this->hasOne(Booking::class, 'document_id');
    }
}
