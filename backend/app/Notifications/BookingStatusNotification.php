<?php

namespace App\Notifications;

use App\Models\Booking;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class BookingStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        private readonly Booking $booking,
        private readonly string $message,
        private readonly ?string $reason = null,
    ) {}

    /**
     * @return array<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        return [
            'booking_id' => $this->booking->id,
            'ticket_number' => $this->booking->ticket_number,
            'title' => $this->booking->title,
            'facility_name' => $this->booking->facility?->name,
            'status' => $this->booking->status,
            'message' => $this->message,
            'reason' => $this->reason,
        ];
    }
}
