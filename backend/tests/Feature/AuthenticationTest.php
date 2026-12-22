<?php

namespace Tests\Feature;

use App\Exceptions\GoogleProviderUnavailable;
use App\Models\Facility;
use App\Models\User;
use App\Services\GoogleIdentityService;
use Database\Seeders\FacilityCatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Mockery\MockInterface;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_access_private_endpoints(): void
    {
        $this->getJson('/api/v1/me')
            ->assertUnauthorized()
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');

        foreach (['bookings', 'notifications', 'admin/overview'] as $path) {
            $this->getJson("/api/v1/{$path}")->assertUnauthorized();
        }
    }

    public function test_guest_can_explore_facilities_and_schedules(): void
    {
        $this->seed(FacilityCatalogSeeder::class);
        $id = Facility::where('status', 'ACTIVE')->where('bookable', true)->firstOrFail()->id;
        $range = 'start_at=2027-01-01T00:00:00Z&end_at=2027-01-02T00:00:00Z';

        foreach (['locations', 'faculties', 'facilities', "facilities/{$id}", "facilities/{$id}/availability?{$range}", "calendar?{$range}"] as $path) {
            $this->getJson("/api/v1/{$path}")->assertOk()->assertJsonStructure(['data']);
        }
    }

    public function test_authenticated_user_receives_safe_session_identity(): void
    {
        $user = $this->user();

        $this->actingAs($user)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.email', $user->email)
            ->assertJsonPath('data.role', User::ROLE_USER)
            ->assertJsonMissingPath('data.google_sub')
            ->assertJsonMissingPath('data.password');
    }

    public function test_disabled_user_is_forbidden_from_session(): void
    {
        $user = $this->user(['is_active' => false]);

        $this->actingAs($user)
            ->getJson('/api/v1/me')
            ->assertForbidden()
            ->assertJsonPath('error.code', 'FORBIDDEN');
    }

    public function test_logout_invalidates_the_session(): void
    {
        $user = $this->user();
        $this->withSession(['logout_marker' => true]);
        $sessionIdBefore = $this->app['session.store']->getId();

        $response = $this->actingAs($user)
            ->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/logout')
            ->assertOk()
            ->assertJsonPath('data.logged_out', true);

        $this->assertGuest('web');
        $response->assertSessionMissing('logout_marker');
        $this->assertNotSame($sessionIdBefore, $this->app['session.store']->getId());
    }

    public function test_csrf_cookie_endpoint_and_cors_support_the_configured_spa_origin(): void
    {
        $csrfResponse = $this->withHeader('Origin', 'http://localhost:5173')
            ->get('/sanctum/csrf-cookie');

        $csrfResponse->assertNoContent();
        $this->assertSame(
            'http://localhost:5173',
            $csrfResponse->headers->get('Access-Control-Allow-Origin')
        );
        $this->assertSame('true', $csrfResponse->headers->get('Access-Control-Allow-Credentials'));

        $preflight = $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'x-xsrf-token,content-type',
        ])->options('/api/v1/logout');

        $preflight->assertNoContent();
        $this->assertSame('true', $preflight->headers->get('Access-Control-Allow-Credentials'));
    }

    public function test_google_redirect_uses_state_nonce_pkce_and_safe_return_path(): void
    {
        config([
            'services.google.client_id' => 'test-client-id',
            'services.google.client_secret' => 'test-secret-not-in-url',
            'services.google.redirect' => 'http://localhost:8000/auth/google/callback',
        ]);

        $response = $this->get('/auth/google/redirect?return_to=%2F%2Fattacker.example');
        $response->assertRedirect();

        parse_str((string) parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);

        $this->assertArrayHasKey('state', $query);
        $this->assertArrayHasKey('nonce', $query);
        $this->assertArrayHasKey('code_challenge', $query);
        $this->assertSame('select_account', $query['prompt']);
        $this->assertArrayNotHasKey('login_hint', $query);
        $this->assertSame('mail.unpad.ac.id', $query['hd']);
        $this->assertStringNotContainsString('test-secret-not-in-url', $response->headers->get('Location'));
        $response->assertSessionHas('auth.return_to', '/app');
        $response->assertSessionHas('google_oidc_nonce');
        $response->assertSessionHas('code_verifier');
        $sessionCookie = collect($response->headers->getCookies())
            ->first(fn ($cookie) => str_contains($cookie->getName(), 'session'));

        $this->assertNotNull($sessionCookie);
        $this->assertTrue($sessionCookie->isHttpOnly());
        $this->assertSame('lax', $sessionCookie->getSameSite());
    }

    public function test_callback_creates_user_rotates_session_and_restores_deep_link(): void
    {
        $this->mock(GoogleIdentityService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('verifiedClaims')->once()->andReturn([
                'sub' => 'google-subject-1',
                'email' => 'Student@mail.unpad.ac.id',
                'email_verified' => true,
                'name' => 'Student Name',
                'picture' => 'https://lh3.googleusercontent.com/profile.png',
            ]);
        });

        $this->withSession(['auth.return_to' => '/app/bookings/new?facility_id=abc&date=2027-01-01']);
        $sessionIdBefore = $this->app['session.store']->getId();

        $response = $this
            ->get('/auth/google/callback?code=mock-code&state=mock-state');

        $response->assertRedirect('http://localhost:5173/app/bookings/new?facility_id=abc&date=2027-01-01');
        $this->assertNotSame($sessionIdBefore, $this->app['session.store']->getId());
        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', [
            'google_sub' => 'google-subject-1',
            'email' => 'student@mail.unpad.ac.id',
            'role' => User::ROLE_USER,
            'is_active' => true,
        ]);

        $this->withHeader('Origin', 'http://localhost:5173')
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.email', 'student@mail.unpad.ac.id');

        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/logout')
            ->assertOk();

        Auth::forgetGuards();
        $this->withHeader('Origin', 'http://localhost:5173')
            ->getJson('/api/v1/me')
            ->assertUnauthorized();
    }

    public function test_google_provider_failure_redirects_with_a_safe_error_reason(): void
    {
        $this->mock(GoogleIdentityService::class, function (MockInterface $mock): void {
            $mock->shouldReceive('verifiedClaims')
                ->once()
                ->andThrow(GoogleProviderUnavailable::duringAuthentication());
        });

        $this->get('/auth/google/callback?code=mock-code&state=mock-state')
            ->assertRedirect('http://localhost:5173/auth/error?reason=google_unavailable');
    }

    public function test_admin_scope_middleware_restricts_roles_and_facilities(): void
    {
        $this->seed(FacilityCatalogSeeder::class);
        $facilities = Facility::query()->orderBy('name')->get();
        $first = $facilities[0];
        $second = $facilities[1];

        Route::get('/api/v1/test/admin/facilities/{facility}', fn () => response()->json(['data' => true]))
            ->middleware(['auth:sanctum', 'active', 'role:SARPRAS_ADMIN', 'facility.scope']);

        $user = $this->user();
        $this->actingAs($user)
            ->getJson("/api/v1/test/admin/facilities/{$first->id}")
            ->assertForbidden();

        $admin = $this->user([
            'email' => 'admin@mail.unpad.ac.id',
            'google_sub' => 'google-admin-subject',
            'role' => User::ROLE_SARPRAS_ADMIN,
        ]);
        $admin->administeredFacilities()->attach($first->id);

        $this->actingAs($admin)
            ->getJson("/api/v1/test/admin/facilities/{$first->id}")
            ->assertOk();

        $this->actingAs($admin)
            ->getJson("/api/v1/test/admin/facilities/{$second->id}")
            ->assertForbidden()
            ->assertJsonPath('error.code', 'FORBIDDEN');
    }

    public function test_admin_provisioning_command_assigns_only_requested_facilities(): void
    {
        $this->seed(FacilityCatalogSeeder::class);
        $facility = Facility::query()->firstOrFail();
        $admin = $this->user(['email' => 'admin@mail.unpad.ac.id', 'google_sub' => 'google-admin']);

        $this->artisan('petak:provision-admin', [
            'email' => $admin->email,
            'facility_ids' => [$facility->id],
            '--force' => true,
        ])->assertExitCode(0);

        $this->assertDatabaseHas('users', [
            'id' => $admin->id,
            'role' => User::ROLE_SARPRAS_ADMIN,
        ]);
        $this->assertTrue($admin->administeredFacilities()->whereKey($facility->id)->exists());
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function user(array $attributes = []): User
    {
        return User::factory()->create(array_merge([
            'email' => 'user@mail.unpad.ac.id',
            'google_sub' => 'google-user-'.fake()->unique()->numerify('######'),
            'role' => User::ROLE_USER,
            'is_active' => true,
        ], $attributes));
    }
}
