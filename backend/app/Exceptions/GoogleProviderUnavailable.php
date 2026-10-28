<?php

namespace App\Exceptions;

use RuntimeException;

class GoogleProviderUnavailable extends RuntimeException
{
    public static function duringAuthentication(): self
    {
        return new self('Google sign-in is temporarily unavailable.');
    }
}
