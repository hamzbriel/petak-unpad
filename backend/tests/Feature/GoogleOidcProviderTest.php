<?php

namespace Tests\Feature;

use App\Auth\GoogleOidcProvider;
use App\Exceptions\GoogleIdentityRejected;
use App\Exceptions\GoogleProviderUnavailable;
use Firebase\JWT\JWT;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\Psr7\Request as PsrRequest;
use GuzzleHttp\Psr7\Response;
use Illuminate\Http\Request;
use Laravel\Socialite\Two\InvalidStateException;
use phpseclib4\Crypt\RSA;
use Tests\TestCase;

class GoogleOidcProviderTest extends TestCase
{
    public function test_google_id_token_signature_nonce_and_verified_email_are_checked(): void
    {
        [$privateKey, $jwks] = $this->signingKeys();
        $provider = $this->provider($this->claims($privateKey), $jwks);

        $identity = $provider->user()->getRaw();

        $this->assertSame('google-subject-1', $identity['sub']);
        $this->assertSame('student@mail.unpad.ac.id', $identity['email']);
    }

    public function test_google_id_token_with_a_wrong_nonce_is_rejected(): void
    {
        [$privateKey, $jwks] = $this->signingKeys();
        $provider = $this->provider($this->claims($privateKey, ['nonce' => 'wrong']), $jwks);

        $this->expectException(GoogleIdentityRejected::class);
        $provider->user();
    }

    public function test_oauth_state_mismatch_is_rejected_before_token_exchange(): void
    {
        $request = Request::create('/auth/google/callback?code=mock-code&state=attacker-state');
        $session = app('session.store');
        $session->start();
        $session->put('state', 'expected-state');
        $session->put('google_oidc_nonce', 'expected-nonce');
        $request->setLaravelSession($session);

        $provider = new GoogleOidcProvider(
            $request,
            'test-client-id',
            'test-secret',
            'http://localhost/auth/google/callback',
            ['handler' => new MockHandler([])]
        );

        $this->expectException(InvalidStateException::class);
        $provider->user();
    }

    public function test_token_exchange_failure_is_mapped_without_exposing_provider_response(): void
    {
        $request = Request::create('/auth/google/callback?code=mock-code&state=expected-state');
        $session = app('session.store');
        $session->start();
        $session->put('state', 'expected-state');
        $session->put('google_oidc_nonce', 'expected-nonce');
        $request->setLaravelSession($session);

        $provider = new GoogleOidcProvider(
            $request,
            'test-client-id',
            'test-secret',
            'http://localhost/auth/google/callback',
            ['handler' => new MockHandler([
                new ConnectException(
                    'sensitive provider response',
                    new PsrRequest('POST', 'https://oauth2.googleapis.com/token')
                ),
            ])]
        );

        try {
            $provider->user();
            $this->fail('A failed token exchange should stop authentication.');
        } catch (GoogleProviderUnavailable $exception) {
            $this->assertSame('Google sign-in is temporarily unavailable.', $exception->getMessage());
            $this->assertStringNotContainsString('sensitive provider response', $exception->getMessage());
            $this->assertNull($exception->getPrevious());
        }
    }

    public function test_jwks_request_failure_is_mapped_without_exposing_provider_response(): void
    {
        [$privateKey] = $this->signingKeys();
        $request = Request::create('/auth/google/callback?code=mock-code&state=expected-state');
        $session = app('session.store');
        $session->start();
        $session->put('state', 'expected-state');
        $session->put('google_oidc_nonce', 'expected-nonce');
        $request->setLaravelSession($session);

        $provider = new GoogleOidcProvider(
            $request,
            'test-client-id',
            'test-secret',
            'http://localhost/auth/google/callback',
            ['handler' => new MockHandler([
                new Response(200, ['Content-Type' => 'application/json'], json_encode([
                    'access_token' => 'non-persisted-test-token',
                    'id_token' => $this->claims($privateKey),
                ], JSON_THROW_ON_ERROR)),
                new ConnectException(
                    'sensitive provider response',
                    new PsrRequest('GET', 'https://www.googleapis.com/oauth2/v3/certs')
                ),
            ])]
        );

        try {
            $provider->user();
            $this->fail('A failed JWKS request should stop authentication.');
        } catch (GoogleProviderUnavailable $exception) {
            $this->assertSame('Google sign-in is temporarily unavailable.', $exception->getMessage());
            $this->assertStringNotContainsString('sensitive provider response', $exception->getMessage());
            $this->assertNull($exception->getPrevious());
        }
    }

    /**
     * @param  array<string, mixed>  $jwks
     */
    private function provider(string $idToken, array $jwks): GoogleOidcProvider
    {
        $request = Request::create('/auth/google/callback?code=mock-code&state=expected-state');
        $session = app('session.store');
        $session->start();
        $session->put('state', 'expected-state');
        $session->put('google_oidc_nonce', 'expected-nonce');
        $request->setLaravelSession($session);

        $handler = new MockHandler([
            new Response(200, ['Content-Type' => 'application/json'], json_encode([
                'access_token' => 'non-persisted-test-token',
                'id_token' => $idToken,
                'token_type' => 'Bearer',
                'expires_in' => 3600,
            ], JSON_THROW_ON_ERROR)),
        ]);

        return new class($request, 'test-client-id', 'test-secret', 'http://localhost/auth/google/callback', ['handler' => $handler], $jwks) extends GoogleOidcProvider
        {
            /**
             * @param  array<string, mixed>  $jwks
             */
            public function __construct(
                Request $request,
                string $clientId,
                string $clientSecret,
                string $redirectUrl,
                array $guzzle,
                private readonly array $jwks
            ) {
                parent::__construct($request, $clientId, $clientSecret, $redirectUrl, $guzzle);
            }

            protected function getGoogleJwks(): array
            {
                return $this->jwks;
            }
        };
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function claims(string $privateKey, array $overrides = []): string
    {
        return JWT::encode(array_merge([
            'iss' => 'https://accounts.google.com',
            'aud' => 'test-client-id',
            'sub' => 'google-subject-1',
            'email' => 'student@mail.unpad.ac.id',
            'email_verified' => true,
            'iat' => time(),
            'exp' => time() + 3600,
            'nonce' => 'expected-nonce',
        ], $overrides), $privateKey, 'RS256', 'test-key-id');
    }

    /**
     * @return array{0: string, 1: array<string, mixed>}
     */
    private function signingKeys(): array
    {
        $privateKey = RSA::createKey(2048)->toString('PKCS8');
        $opensslPublicKey = openssl_pkey_get_public(
            RSA::loadPrivateKey($privateKey)->getPublicKey()->toString('PKCS8')
        );
        $this->assertNotFalse($opensslPublicKey);
        $details = openssl_pkey_get_details($opensslPublicKey);
        $this->assertIsArray($details);

        return [
            $privateKey,
            [
                'keys' => [[
                    'kty' => 'RSA',
                    'kid' => 'test-key-id',
                    'use' => 'sig',
                    'alg' => 'RS256',
                    'n' => $this->base64Url($details['rsa']['n']),
                    'e' => $this->base64Url($details['rsa']['e']),
                ]],
            ],
        ];
    }

    private function base64Url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
