<?php

namespace App\Services;

use App\Models\Facility;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

class BookingRules
{
    public const MAX_DURATION_MINUTES = 7 * 24 * 60;

    public function validate(
        Facility $facility,
        int $participants,
        CarbonImmutable $startsAt,
        CarbonImmutable $endsAt,
    ): void {
        $errors = [];

        if ($facility->status !== 'ACTIVE' || ! $facility->bookable) {
            $errors['facility_id'][] = 'Fasilitas ini tidak aktif atau tidak dapat dipinjam.';
        }

        if ($participants < 1) {
            $errors['participants'][] = 'Jumlah peserta minimal 1 orang.';
        } elseif ($participants > $facility->capacity) {
            $errors['participants'][] = 'Jumlah peserta melebihi kapasitas fasilitas.';
        }

        if ($startsAt->greaterThanOrEqualTo($endsAt)) {
            $errors['ends_at'][] = 'Waktu selesai harus setelah waktu mulai.';
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $jakartaStart = $startsAt->setTimezone('Asia/Jakarta');
        $jakartaEnd = $endsAt->setTimezone('Asia/Jakarta');
        $now = CarbonImmutable::now('UTC');
        $leadHours = $facility->lead_hours ?? 24;
        $horizonDays = $facility->horizon_days ?? 90;
        $durationSeconds = $endsAt->getTimestamp() - $startsAt->getTimestamp();
        $durationMinutes = $durationSeconds / 60;
        $maximumDuration = min(
            $facility->max_duration_minutes ?? self::MAX_DURATION_MINUTES,
            self::MAX_DURATION_MINUTES,
        );
        $opensAt = $facility->opens_at ? substr((string) $facility->opens_at, 0, 8) : '07:00:00';
        $closesAt = $facility->closes_at ? substr((string) $facility->closes_at, 0, 8) : '22:00:00';

        if ($startsAt->lessThan($now->addHours($leadHours))) {
            $errors['starts_at'][] = 'Pengajuan harus dibuat sesuai batas waktu pemesanan fasilitas.';
        }

        if ($startsAt->greaterThan($now->addDays($horizonDays))) {
            $errors['starts_at'][] = 'Tanggal peminjaman melewati jangka waktu pemesanan fasilitas.';
        }

        if ($durationSeconds <= 0) {
            $errors['ends_at'][] = 'Waktu selesai harus setelah waktu mulai.';
        } elseif ($durationMinutes > $maximumDuration) {
            $errors['ends_at'][] = $maximumDuration === self::MAX_DURATION_MINUTES
                ? 'Durasi peminjaman maksimal 7 hari.'
                : 'Durasi peminjaman melebihi batas durasi fasilitas.';
        }

        if ($jakartaStart->minute % 15 !== 0 || $jakartaStart->second !== 0) {
            $errors['starts_at'][] = 'Waktu mulai harus mengikuti kelipatan 15 menit.';
        }

        $startTime = $jakartaStart->format('H:i:s');
        $endTime = $jakartaEnd->format('H:i:s');
        if ($startTime < $opensAt || $startTime >= $closesAt) {
            $errors['starts_at'][] = "Waktu mulai harus dalam jam operasional ($opensAt sampai sebelum $closesAt WIB).";
        }
        if ($endTime <= $opensAt || $endTime > $closesAt) {
            $errors['ends_at'][] = "Waktu selesai harus setelah $opensAt dan paling lambat $closesAt WIB.";
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
