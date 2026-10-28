<?php

namespace App\Http\Controllers\Auth;

use App\Exceptions\GoogleIdentityRejected;
use App\Exceptions\GoogleProviderUnavailable;
use App\Http\Controllers\Controller;
use App\Services\GoogleIdentityService;
use App\Services\GoogleUserProvisioner;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Laravel\Socialite\Two\InvalidStateException;

class GoogleAuthController extends Controller
{
    public function redirect(Request $request, GoogleIdentityService $identities): RedirectResponse
    {
        $request->session()->put('auth.return_to', $this->safeReturnPath($request->query('return_to')));

        return $identities->redirect();
    }

    public function callback(
        Request $request,
        GoogleIdentityService $identities,
        GoogleUserProvisioner $users
    ): RedirectResponse {
        if ($request->query('error') || ! $request->query('code')) {
            return $this->errorRedirect($request, 'google_cancelled');
        }

        try {
            $user = $users->provision($identities->verifiedClaims());
        } catch (InvalidStateException|GoogleIdentityRejected) {
            return $this->errorRedirect($request, 'account_not_eligible');
        } catch (GoogleProviderUnavailable) {
            Log::warning('Google sign-in provider request failed.');

            return $this->errorRedirect($request, 'google_unavailable');
        }

        $returnPath = $request->session()->pull('auth.return_to', '/app');
        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return redirect()->to(rtrim(config('petak.frontend_url'), '/').$returnPath);
    }

    private function safeReturnPath(mixed $value): string
    {
        if (
            ! is_string($value) ||
            str_contains($value, '\\') ||
            str_contains($value, "\r") ||
            str_contains($value, "\n")
        ) {
            return '/app';
        }

        $parts = parse_url($value);
        $path = is_array($parts) ? ($parts['path'] ?? '') : '';

        if (
            ! is_string($path) ||
            ! preg_match('#^/(app|admin)(/|$)#', $path) ||
            isset($parts['scheme']) ||
            isset($parts['host']) ||
            isset($parts['user']) ||
            isset($parts['pass'])
        ) {
            return '/app';
        }

        return $path.(isset($parts['query']) ? '?'.$parts['query'] : '');
    }

    private function errorRedirect(Request $request, string $reason): RedirectResponse
    {
        $request->session()->forget(['google_oidc_nonce', 'auth.return_to']);

        return redirect()->to(
            rtrim(config('petak.frontend_url'), '/').'/auth/error?reason='.rawurlencode($reason)
        );
    }
}
