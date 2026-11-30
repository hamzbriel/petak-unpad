<?php

namespace Tests\Concerns;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use RuntimeException;

trait RefreshDatabaseSafely
{
    use RefreshDatabase {
        refreshDatabase as protected refreshDatabaseWithFreshSchema;
    }

    protected function refreshDatabase(): void
    {
        if (! filter_var(env('TEST_DB_PRESERVE_EXISTING', false), FILTER_VALIDATE_BOOLEAN)) {
            $this->refreshDatabaseWithFreshSchema();

            return;
        }

        $connection = DB::connection();
        $database = $connection->getDatabaseName();

        if ($connection->getDriverName() !== 'pgsql' || ! str_ends_with($database, '_test')) {
            throw new RuntimeException('TEST_DB_PRESERVE_EXISTING requires an isolated PostgreSQL database ending in _test.');
        }

        $this->beginDatabaseTransaction();
    }
}
