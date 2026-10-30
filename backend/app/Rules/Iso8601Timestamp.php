<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class Iso8601Timestamp implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (
            ! is_string($value)
            || ! preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i', $value)
            || strtotime($value) === false
        ) {
            $fail('Gunakan waktu ISO 8601 dengan zona waktu, misalnya 2026-10-28T06:00:00Z.');
        }
    }
}
