# PetaK — Development Documentation Pack

**Status:** baseline rancangan v1.0 — 27 Oktober 2026. **Bahasa produk:** Indonesia. **Zona waktu:** Asia/Jakarta.

PetaK adalah aplikasi web responsif untuk penelusuran, kalender ketersediaan, pengajuan, verifikasi, dan bukti peminjaman fasilitas kampus Unpad Jatinangor. Frontend mobile mengikuti Figma; desktop merupakan adaptasi responsif dan dashboard Sarpras merupakan rancangan baru yang konsisten.

## Sumber kebenaran dan prioritas
1. `docs/product/decisions.md` — keputusan produk yang disepakati, termasuk perubahan dari sumber awal.
2. `docs/product/business-rules.md` + `docs/product/requirements.md` — perilaku sistem dan acceptance criteria.
3. `docs/backend/data-model.md` + `docs/backend/api-contract.md` — struktur data/kontrak, konsisten dengan aturan bisnis.
4. `docs/design/design-system.md` + `docs/design/figma-screen-map.md` — gaya dan perancangan UI.
5. `docs/architecture/architecture.md` + `docs/architecture/tech-stack.md` — pilihan teknologi.
6. `AGENTS.md` + `docs/delivery/implementation-plan.md` — tata kerja coding agent.

Ketika sumber awal bertentangan dengan keputusan baseline, gunakan dokumen keputusan, dan catat selisih dalam `docs/reference/source-alignment.md`. Jangan diam-diam mengubah kontrak. Seluruh file adalah **rancangan**, bukan klaim fitur telah diimplementasikan.

## Daftar dokumen
- **Panduan agent:** `AGENTS.md`, `CONTRIBUTING.md`
- **Produk:** `docs/product/vision-scope.md`, `requirements.md`, `user-flows.md`, `business-rules.md`, `decisions.md`
- **Desain:** `docs/design/figma-screen-map.md`, `design-system.md`, `responsive-layouts.md`, `ui-states-accessibility.md`
- **Arsitektur:** `docs/architecture/tech-stack.md`, `architecture.md`, `security-auth.md`
- **Backend:** `docs/backend/data-model.md`, `api-contract.md`, `events-notifications.md`, `booking-concurrency.md`
- **Frontend:** `docs/frontend/frontend-structure.md`
- **Kualitas:** `docs/quality/test-strategy.md`, `acceptance-matrix.md`
- **Delivery:** `docs/delivery/implementation-plan.md`, `local-setup.md`, `deployment-operations.md`, `change-log.md`
- **Referensi:** `docs/reference/source-alignment.md`

## Mulai implementasi
1. Baca `AGENTS.md` dan `docs/product/decisions.md`.
2. Pastikan akses file Figma dan ekspor aset resmi; jangan pakai URL aset Figma sementara dalam kode.
3. Implementasikan Sprint 0 pada `implementation-plan.md`; baru lanjut setelah quality gate lulus.
4. Buat kode aplikasi pada `frontend/` dan `backend/` (direktori tersebut belum termasuk paket, karena ini **paket perancangan**).
5. Jangan mengaktifkan Google OAuth publik atau mengunggah data pribadi ke repositori.

## Referensi
- Dokumen sumber: `Dokumentasi Teknis Aplikasi.docx` (unggahan proyek; judul internal *Sistem Informasi Peminjaman dan Ketersediaan Fasilitas Kampus Real-Time*).
- Figma: https://www.figma.com/design/11ko2R3V476CUp9isDoam8/240008_240017_240029_240039_240064_240091_Prototype
- Frame dipetakan berdasarkan metadata Figma, dan token terverifikasi pada node `98:1058`.
