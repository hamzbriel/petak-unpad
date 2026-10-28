<?php

namespace Tests\Feature;

use App\Exceptions\GoogleIdentityRejected;
use App\Models\User;
use App\Services\GoogleUserProvisioner;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GoogleUserProvisionerTest extends TestCase
{
    use RefreshDatabase;

    public function test_verified_allowed_identity_creates_user_without_a_password(): void
    {
        $user = app(GoogleUserProvisioner::class)->provision($this->claims());

        $this->assertSame('google-subject-1', $user->google_sub);
        $this->assertSame('student@mail.unpad.ac.id', $user->email);
        $this->assertSame(User::ROLE_USER, $user->role);
        $this->assertTrue($user->is_active);
        $this->assertNull($user->password);
        $this->assertNotNull($user->email_verified_at);
        $this->assertNotNull($user->last_login_at);
    }

    public function test_existing_verified_email_is_linked_once_and_google_subject_is_stable(): void
    {
        $existing = User::factory()->create([
            'email' => 'student@mail.unpad.ac.id',
            'google_sub' => null,
            'role' => User::ROLE_USER,
        ]);
        $provisioner = app(GoogleUserProvisioner::class);

        $firstLogin = $provisioner->provision($this->claims());
        $secondLogin = $provisioner->provision($this->claims(['name' => 'Updated Name']));

        $this->assertSame($existing->id, $firstLogin->id);
        $this->assertSame($firstLogin->id, $secondLogin->id);
        $this->assertSame('Updated Name', $secondLogin->name);
        $this->assertSame(1, User::query()->where('email', 'student@mail.unpad.ac.id')->count());
    }

    public function test_conflicting_google_subject_is_not_linked_by_email_alone(): void
    {
        User::factory()->create([
            'email' => 'student@mail.unpad.ac.id',
            'google_sub' => 'another-google-subject',
        ]);

        $this->expectException(GoogleIdentityRejected::class);

        app(GoogleUserProvisioner::class)->provision($this->claims());
    }

    public function test_inactive_account_cannot_sign_in(): void
    {
        User::factory()->create([
            'email' => 'student@mail.unpad.ac.id',
            'google_sub' => 'google-subject-1',
            'is_active' => false,
        ]);

        $this->expectException(GoogleIdentityRejected::class);

        app(GoogleUserProvisioner::class)->provision($this->claims());
    }

    public function test_unverified_or_non_exact_email_domain_is_rejected(): void
    {
        $provisioner = app(GoogleUserProvisioner::class);

        foreach ([
            $this->claims(['email_verified' => false]),
            $this->claims(['email' => 'student@mail.unpad.ac.id.evil.test']),
            $this->claims(['email' => 'student@other.example']),
            $this->claims(['email' => null]),
        ] as $claims) {
            try {
                $provisioner->provision($claims);
                $this->fail('An ineligible Google identity was accepted.');
            } catch (GoogleIdentityRejected) {
                $this->assertDatabaseCount('users', 0);
            }
        }
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function claims(array $overrides = []): array
    {
        return array_merge([
            'sub' => 'google-subject-1',
            'email' => 'student@mail.unpad.ac.id',
            'email_verified' => true,
            'name' => 'Student Name',
            'picture' => 'https://lh3.googleusercontent.com/profile.png',
        ], $overrides);
    }
}
