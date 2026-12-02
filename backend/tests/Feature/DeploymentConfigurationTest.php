<?php

namespace Tests\Feature;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class DeploymentConfigurationTest extends TestCase
{
    public function test_forwarded_https_requires_a_trusted_proxy(): void
    {
        Route::get('/_deployment/scheme', fn (Request $request) => ['secure' => $request->isSecure()]);
        config(['trustedproxy.proxies' => null]);
        $this->withHeader('X-Forwarded-Proto', 'https')->getJson('/_deployment/scheme')
            ->assertOk()->assertJsonPath('secure', false);

        config(['trustedproxy.proxies' => '*']);
        $this->getJson('/_deployment/scheme')->assertOk()->assertJsonPath('secure', true);
    }

    public function test_s3_documents_use_private_visibility(): void
    {
        $this->assertSame('private', config('filesystems.disks.s3.visibility'));
    }

    public function test_proxy_configuration_is_available_without_trusting_local_requests(): void
    {
        $this->assertIsArray(config('trustedproxy'));
        $this->assertEmpty(config('trustedproxy.proxies'));
    }
}
