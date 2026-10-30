<?php

namespace App\Services;

use App\Models\Facility;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

class BookingRules
{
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
        $minimumDuration = $facility->min_duration_minutes ?? 30;
        $maximumDuration = $facility->max_duration_minutes ?? 720;
        $opensAt = $facility->opens_at ? substr((string) $facility->opens_at, 0, 8) : '07:00:00';
        $closesAt = $facility->closes_at ? substr((string) $facility->closes_at, 0, 8) : '22:00:00';

        if ($startsAt->lessThan($now->addHours($leadHours))) {
            $errors['starts_at'][] = 'Pengajuan harus dibuat sesuai batas waktu pemesanan fasilitas.';
        }

        if ($startsAt->greaterThan($now->addDays($horizonDays))) {
            $errors['starts_at'][] = 'Tanggal peminjaman melewati jangka waktu pemesanan fasilitas.';
        }

        if ($jakartaStart->toDateString() !== $jakartaEnd->toDateString()) {
            $errors['ends_at'][] = 'Waktu mulai dan selesai harus berada pada tanggal yang sama.';
        }

        if ($durationSeconds <= 0) {
            $errors['ends_at'][] = 'Waktu selesai harus setelah waktu mulai.';
        } elseif ($durationMinutes < $minimumDuration || $durationMinutes > $maximumDuration) {
            $errors['ends_at'][] = 'Durasi peminjaman tidak sesuai ketentuan fasilitas.';
        }

        if ($jakartaStart->minute % 15 !== 0 || $jakartaStart->second !== 0) {
            $errors['starts_at'][] = 'Waktu mulai harus mengikuti kelipatan 15 menit.';
        }

        if ($jakartaStart->format('H:i:s') < $opensAt || $jakartaEnd->format('H:i:s') > $closesAt) {
            $errors['starts_at'][] = 'Jadwal harus berada dalam jam operasional fasilitas.';
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
