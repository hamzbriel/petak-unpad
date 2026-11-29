<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }

        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION prevent_booking_status_event_mutation()
            RETURNS trigger
            LANGUAGE plpgsql
            AS $$
            BEGIN
                RAISE EXCEPTION 'booking_status_events is append-only';
            END;
            $$
            SQL);
        DB::unprepared(<<<'SQL'
            DROP TRIGGER IF EXISTS booking_status_events_append_only ON booking_status_events
            SQL);
        DB::unprepared(<<<'SQL'
            CREATE TRIGGER booking_status_events_append_only
            BEFORE UPDATE OR DELETE ON booking_status_events
            FOR EACH ROW EXECUTE FUNCTION prevent_booking_status_event_mutation()
            SQL);
    }

    public function down(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::unprepared('DROP TRIGGER IF EXISTS booking_status_events_append_only ON booking_status_events');
            DB::unprepared('DROP FUNCTION IF EXISTS prevent_booking_status_event_mutation()');
        }
    }
};
