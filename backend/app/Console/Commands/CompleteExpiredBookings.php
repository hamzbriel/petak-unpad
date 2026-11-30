<?php

namespace App\Console\Commands;

use App\Models\Booking;
use App\Notifications\BookingStatusNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class CompleteExpiredBookings extends Command
{
    protected $signature = 'bookings:complete-expired';

    protected $description = 'Mark approved bookings as completed after their end time.';

    public function handle(): int
    {
        $completed = 0;

        Booking::query()
            ->where('status', Booking::STATUS_APPROVED)
            ->where('ends_at', '<=', now('UTC'))
            ->orderBy('id')
            ->chunkById(100, function ($bookings) use (&$completed): void {
                foreach ($bookings as $booking) {
                    $didComplete = DB::transaction(function () use ($booking): bool {
                        $locked = Booking::query()->whereKey($booking->id)->lockForUpdate()->firstOrFail();

                        if ($locked->status !== Booking::STATUS_APPROVED || $locked->ends_at->isFuture()) {
                            return false;
                        }

                        $locked->update(['status' => Booking::STATUS_COMPLETED]);
                        $locked->statusEvents()->create([
                            'from_status' => Booking::STATUS_APPROVED,
                            'to_status' => Booking::STATUS_COMPLETED,
                            'actor_user_id' => null,
                            'created_at' => now('UTC'),
                        ]);
                        $locked->user()->firstOrFail()->notify(new BookingStatusNotification(
                            $locked,
                            "{$locked->title} telah selesai.",
                        ));

                        return true;
                    });

                    if ($didComplete) {
                        $completed++;
                    }
                }
            });

        $this->info("Completed {$completed} expired booking(s).");

        return self::SUCCESS;
    }
}
