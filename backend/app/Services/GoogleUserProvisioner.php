<?php

namespace App\Services;

use App\Exceptions\GoogleIdentityRejected;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class GoogleUserProvisioner
{
    /**
     * @param  array<string, mixed>  $claims
     */
    public function provision(array $claims): User
    {
        $email = $this->verifiedAllowedEmail($claims);
        $subject = $claims['sub'] ?? null;

        if (! is_string($subject) || $subject === '') {
            throw GoogleIdentityRejected::notEligible();
        }

        return DB::transaction(function () use ($claims, $email, $subject): User {
            $user = User::query()->where('google_sub', $subject)->lockForUpdate()->first();
            $emailOwner = User::query()
                ->whereRaw('LOWER(email) = ?', [$email])
                ->lockForUpdate()
                ->first();

            if ($user && $emailOwner && $emailOwner->isNot($user)) {
                throw GoogleIdentityRejected::accountConflict();
            }

            if (! $user) {
                if ($emailOwner?->google_sub && $emailOwner->google_sub !== $subject) {
                    throw GoogleIdentityRejected::accountConflict();
                }

                $user = $emailOwner ?? new User;
                $user->google_sub = $subject;
                $user->role ??= User::ROLE_USER;
                $user->is_active ??= true;
            }

            if (! $user->is_active) {
                throw GoogleIdentityRejected::accountDisabled();
            }

            $user->email = $email;
            $user->email_verified_at = now();
            $user->name = trim((string) ($claims['name'] ?? '')) ?: explode('@', $email)[0];
            $user->avatar_url = $this->httpsImageUrl($claims['picture'] ?? null);
            $user->last_login_at = now();
            $user->save();

            return $user;
        }, attempts: 3);
    }

    /**
     * @param  array<string, mixed>  $claims
     */
    private function verifiedAllowedEmail(array $claims): string
    {
        $email = strtolower(trim((string) ($claims['email'] ?? '')));
        $parts = explode('@', $email);
        $allowedDomain = strtolower((string) config('petak.allowed_google_email_domain'));

        if (
            ($claims['email_verified'] ?? false) !== true ||
            count($parts) !== 2 ||
            $parts[0] === '' ||
            ! filter_var($email, FILTER_VALIDATE_EMAIL) ||
            $parts[1] !== $allowedDomain
        ) {
            throw GoogleIdentityRejected::notEligible();
        }

        return $email;
    }

    private function httpsImageUrl(mixed $value): ?string
    {
        if (! is_string($value) || filter_var($value, FILTER_VALIDATE_URL) === false) {
            return null;
        }

        return parse_url($value, PHP_URL_SCHEME) === 'https' ? $value : null;
    }
}
