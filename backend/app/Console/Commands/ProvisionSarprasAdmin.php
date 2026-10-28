<?php

namespace App\Console\Commands;

use App\Models\Facility;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ProvisionSarprasAdmin extends Command
{
    protected $signature = 'petak:provision-admin {email} {facility_ids*} {--force}';

    protected $description = 'Assign SARPRAS_ADMIN to an existing Google user and limit facility scope';

    public function handle(): int
    {
        $email = strtolower(trim((string) $this->argument('email')));
        $facilityIds = array_values(array_unique($this->argument('facility_ids')));

        if (! filter_var($email, FILTER_VALIDATE_EMAIL) || $facilityIds === []) {
            $this->error('Provide a valid email address and at least one facility ID.');

            return self::FAILURE;
        }

        $user = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();

        if (! $user || ! $user->google_sub || ! $user->is_active) {
            $this->error('The account must be an active user with a verified Google identity.');

            return self::FAILURE;
        }

        $facilities = Facility::query()->whereIn('id', $facilityIds)->get();

        if ($facilities->count() !== count($facilityIds)) {
            $this->error('One or more facility IDs do not exist.');

            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm(
            "Assign SARPRAS_ADMIN to {$user->email} for {$facilities->count()} facilities?"
        )) {
            return self::FAILURE;
        }

        DB::transaction(function () use ($user, $facilityIds): void {
            $user->role = User::ROLE_SARPRAS_ADMIN;
            $user->save();
            $user->administeredFacilities()->sync($facilityIds);
        });

        $this->info('Administrator role and facility scope were updated.');

        return self::SUCCESS;
    }
}
