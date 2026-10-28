<?php

namespace App\Auth;

use App\Exceptions\GoogleIdentityRejected;
use App\Exceptions\GoogleProviderUnavailable;
use GuzzleHttp\Exception\GuzzleException;
use Laravel\Socialite\Two\GoogleProvider;
use Laravel\Socialite\Two\InvalidStateException;

class GoogleOidcProvider extends GoogleProvider
{
    private bool $googleJwksRequestFailed = false;

    public function user()
    {
        if ($this->hasInvalidState()) {
            throw new InvalidStateException;
        }

        $nonce = $this->request->session()->pull('google_oidc_nonce');
        try {
            $tokenResponse = $this->getAccessTokenResponse($this->getCode());
        } catch (GuzzleException) {
            throw GoogleProviderUnavailable::duringAuthentication();
        }

        $idToken = $tokenResponse['id_token'] ?? null;

        if (! is_string($nonce) || $nonce === '' || ! is_string($idToken) || $idToken === '') {
            throw GoogleIdentityRejected::notEligible();
        }

        try {
            $claims = $this->getUserFromJwtToken($idToken);
        } catch (\Exception) {
            if ($this->googleJwksRequestFailed) {
                throw GoogleProviderUnavailable::duringAuthentication();
            }

            throw GoogleIdentityRejected::notEligible();
        }

        if (
            ! isset($claims['nonce']) ||
            ! hash_equals($nonce, (string) $claims['nonce']) ||
            ! isset($claims['sub']) ||
            ! is_string($claims['sub']) ||
            $claims['sub'] === '' ||
            ($claims['email_verified'] ?? false) !== true
        ) {
            throw GoogleIdentityRejected::notEligible();
        }

        return $this->userInstance($tokenResponse, $claims);
    }

    protected function getGoogleJwks()
    {
        try {
            return parent::getGoogleJwks();
        } catch (GuzzleException $exception) {
            $this->googleJwksRequestFailed = true;

            throw $exception;
        }
    }
}
