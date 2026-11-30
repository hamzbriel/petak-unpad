<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <style>
        @page { margin: 32px; }
        body { color: #111; font-family: DejaVu Sans, sans-serif; font-size: 12px; }
        .ticket { border: 1px solid #e8dfd0; border-radius: 12px; overflow: hidden; }
        .header { background: #faa21f; padding: 22px 24px; }
        .eyebrow { font-size: 11px; margin: 0 0 8px; }
        h1 { font-size: 20px; margin: 0 0 6px; }
        .facility { font-size: 13px; margin: 0; }
        .details { padding: 18px 24px; }
        table { border-collapse: collapse; width: 100%; }
        td { padding: 8px 0; vertical-align: top; width: 50%; }
        .label { color: #555; display: block; font-size: 10px; margin-bottom: 4px; }
        .value { font-size: 12px; font-weight: bold; }
        .qr { border-top: 1px dashed #c9b99f; padding: 20px; text-align: center; }
        .qr img { height: 190px; width: 190px; }
        .number { font-size: 18px; font-weight: bold; margin: 8px 0 0; }
        .note { color: #555; font-size: 10px; margin-top: 22px; text-align: center; }
    </style>
</head>
<body>
    <section class="ticket">
        <header class="header">
            <p class="eyebrow">E-Ticket Peminjaman Fasilitas</p>
            <h1>{{ $booking->title }}</h1>
            <p class="facility">{{ $booking->facility->name }}</p>
        </header>
        <div class="details">
            <table>
                <tr>
                    <td>
                        <span class="label">Tanggal dan waktu</span>
                        <span class="value">
                            {{ $booking->starts_at->setTimezone('Asia/Jakarta')->locale('id')->translatedFormat('l, d M Y H.i') }}
                            – {{ $booking->ends_at->setTimezone('Asia/Jakarta')->locale('id')->translatedFormat('d M Y H.i') }} WIB
                        </span>
                    </td>
                    <td>
                        <span class="label">Penanggung jawab</span>
                        <span class="value">{{ $booking->pic_name }}</span>
                    </td>
                </tr>
                <tr>
                    <td>
                        <span class="label">Jumlah peserta</span>
                        <span class="value">{{ $booking->participants }} orang</span>
                    </td>
                    <td>
                        <span class="label">Status</span>
                        <span class="value">Disetujui</span>
                    </td>
                </tr>
            </table>
        </div>
        <div class="qr">
            <img src="{{ $qrCodeDataUri }}" alt="QR verifikasi e-ticket">
            <p class="label">Nomor tiket</p>
            <p class="number">{{ $booking->ticket_number }}</p>
        </div>
    </section>
    <p class="note">Tunjukkan e-ticket ini kepada petugas gedung saat pembukaan akses fasilitas.</p>
</body>
</html>
