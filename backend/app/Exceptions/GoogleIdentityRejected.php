<?php

namespace App\Exceptions;

use RuntimeException;

class GoogleIdentityRejected extends RuntimeException
{
    public static function notEligible(): self
    {
        return new self('Google identity does not meet the access requirements.');
    }

    public static function accountConflict(): self
    {
        return new self('Google identity conflicts with an existing application account.');
    }

    public static function accountDisabled(): self
    {
        return new self('This application account is disabled.');
    }
}
