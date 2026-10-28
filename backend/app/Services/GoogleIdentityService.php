<?php

namespace App\Services;

use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;

class GoogleIdentityService
{
    public function redirect(): RedirectResponse
    {
        $nonce = Str::random(64);
        request()->session()->put('google_oidc_nonce', $nonce);

        return Socialite::driver('google')
            ->scopes(['openid', 'email', 'profile'])
            ->with([
                'hd' => config('petak.allowed_google_email_domain'),
                'nonce' => $nonce,
                'prompt' => 'select_account',
            ])
            ->enablePKCE()
            ->redirect();
    }

    /**
     * @return array<string, mixed>
     */
    public function verifiedClaims(): array
    {
        return Socialite::driver('google')
            ->enablePKCE()
            ->user()
            ->getRaw();
    }
}
