<?php

namespace App\Providers;

use App\Auth\GoogleOidcProvider;
use Illuminate\Support\ServiceProvider;
use Laravel\Socialite\Facades\Socialite;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Socialite::extend('google', function ($app) {
            return Socialite::buildProvider(
                GoogleOidcProvider::class,
                $app['config']['services.google']
            );
        });
    }
}
