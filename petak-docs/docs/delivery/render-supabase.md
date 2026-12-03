# Deployment demo gratis: Render + Supabase

Status 2026-12-03: deployment Free aktif di [petak-unpad.onrender.com](https://petak-unpad.onrender.com). Target ini untuk demo/pengujian ringan, bukan SLA layanan kampus.

Hasil pemeriksaan 2026-12-03: frontend lint/build lulus; backend 79 pengujian dan 750 assertions, dengan 5 pengujian PostgreSQL dilewati pada SQLite; Pint dan pemeriksaan sintaks lulus. Image Docker berhasil dibangun di Render. PostgreSQL dan bucket privat S3 terhubung; 23 migrasi, 7 fasilitas dan constraint pencegah overlap sudah terpasang. Dua belas pemeriksaan HTTP/routing/cookie lulus. Scheduler berhasil menjalankan perintah lifecycle setelah HOME proses diperbaiki. Google menerima callback produksi dan menampilkan halaman sign-in, tanpa `redirect_uri_mismatch`; login akun kampus dan alur booking/admin/PDF/QR masih perlu penerimaan pengguna.

Layanan produksi Render: `srv-dc8aigt9el5s73fkr7p0`, Singapore, Free, branch `deploy/render-supabase`. Proyek Supabase: `qxknsdjtvmvjhnybvbat`, Singapore. Layanan awal `srv-dc8a0rlg1s2s7397b7r0` dengan URL `petak-to3n.onrender.com` masih dipertahankan; layanan pengganti dibuat langsung sebagai Web Service untuk memperoleh nama URL yang diminta. Blueprint awal tidak mengelola layanan pengganti. `SEED_FACILITY_CATALOG=false` sudah disetel setelah seed pertama. Seluruh secret disimpan pada Environment Render dan salinan lokal yang diabaikan Git/Docker.

## 1. Buat akun

1. Daftar di [Render](https://dashboard.render.com/register), menggunakan GitHub bila tersedia.
2. Daftar di [Supabase](https://supabase.com/dashboard/sign-up). Buat organisasi Free dan proyek baru untuk PetaK; pilih region dekat Render (misalnya Singapore jika tersedia).
3. Simpan password database di password manager. Jangan kirim password, APP_KEY, OAuth secret atau S3 secret ke chat/GitHub.

Frontend dan Laravel akan berada di satu origin HTTPS Render. Supabase hanya menjadi database dan penyimpanan; login tetap Google OIDC milik Laravel, bukan Supabase Auth.

## 2. Siapkan Supabase sebelum migration

- Buka pengaturan **Data API** dan nonaktifkan **Enable Data API**. Seluruh akses tabel PetaK melalui Laravel. Tabel migration Laravel tidak otomatis memiliki RLS; jangan mengeksposnya melalui REST/GraphQL Supabase. Menonaktifkan Data API tidak menonaktifkan koneksi PostgreSQL atau Storage.
- Buka **Connect > Session pooler**. Salin host, port, database, dan username persis dari dashboard. Biasanya port 5432 dan username `postgres.PROJECT_REF`. Gunakan SSL (`DB_SSLMODE=require`). Session pooler mendukung koneksi IPv4; jangan gunakan transaction pooler port 6543 untuk konfigurasi ini.
- Buka **Storage**, buat bucket `booking-documents` dengan **Public bucket OFF**. Bila menetapkan batas bucket, izinkan PDF sampai 10 MiB (10485760 bytes).
- Buka konfigurasi S3 Storage dan buat **S3 access key**. Salin Access Key ID, Secret Access Key, endpoint, dan region dari dashboard. Kunci ini khusus backend dan memiliki akses luas; jangan masukkan ke variabel `VITE_*` atau frontend.
- Gunakan endpoint S3 dari dashboard, bukan URL REST `/storage/v1/object`. Supabase mendukung protokol S3 melalui endpoint khusus.
- `DB_SEARCH_PATH=public,extensions` mengizinkan migration memakai `btree_gist` termasuk jika extension sudah berada di schema `extensions`.

Referensi: [keamanan Data API](https://supabase.com/docs/guides/api/securing-your-api), [koneksi PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres), [S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication).

## 3. Siapkan repository dan Render

Kode deployment harus sudah di-push ke repository GitHub sebelum Render dapat membangunnya. Jangan ikut commit `.env`, kredensial, atau dokumen upload lokal.

Di Render, pilih **New > Web Service**, hubungkan repository PetaK dan branch yang memuat perubahan deployment ini.

| Pengaturan | Nilai |
|---|---|
| Language / runtime | Docker |
| Root directory | Kosong (root monorepo) |
| Dockerfile path | `./Dockerfile` |
| Docker build context | `.` |
| Region | Singapore bila tersedia |
| Instance type | Free |
| Health check path | `/up` |
| Port | `8080` (image juga membaca `PORT`) |

Alternatif: buat Blueprint menggunakan `render.yaml`. Pilih satu cara, jangan membuat dua layanan untuk aplikasi yang sama.

Docker memasang dependency menggunakan `package-lock.json` di root monorepo, membangun workspace React `frontend/`, memasang dependency PHP, lalu melayani hasil build dan Laravel dengan Apache. Lockfile lama di `frontend/` tidak digunakan untuk deployment. Tidak perlu Build Command Vite tambahan atau hosting frontend terpisah. `VITE_*` produksi secara default memakai origin browser, sehingga tidak perlu menyisipkan URL saat build.

## 4. Isi Environment

Gunakan [template produksi](../../../../deploy/.env.production.example). Template hanya berisi nama variabel dan placeholder. Isi secret langsung di Render **Environment**. Jangan deploy menggunakan placeholder.

Untuk membuat APP_KEY baru, jalankan di terminal lokal dalam `backend/`:

```powershell
php artisan key:generate --show
```

Salin hasilnya ke `APP_KEY` Render dan simpan aman. Gunakan kunci yang sama pada redeploy berikutnya. Database cloud baru boleh memakai kunci baru; migrasi data lama yang memiliki token terenkripsi harus memakai kunci lama yang sesuai. Jangan menjalankan key generation setiap startup.

Setelah URL layanan Render diketahui, gunakan origin HTTPS yang sama (tanpa slash akhir) untuk:

- `APP_URL` dan `FRONTEND_URL`: `https://NAMA-AKTUAL.onrender.com`.
- `SANCTUM_STATEFUL_DOMAINS`: `NAMA-AKTUAL.onrender.com`, tanpa `https://`.
- `GOOGLE_REDIRECT_URI`: `https://NAMA-AKTUAL.onrender.com/auth/google/callback`.

Tetapkan `SESSION_DOMAIN=null`, `SESSION_SECURE_COOKIE=true`, dan `SESSION_SAME_SITE=lax`. `TRUSTED_PROXIES=*` hanya untuk container di belakang reverse proxy Render; gunakan daftar IP proxy untuk hosting yang dapat diakses langsung.

Isi seluruh variabel PostgreSQL dan S3 dari langkah 2. Tidak perlu `DB_URL`; jika pernah mengisinya, hapus agar tidak menimpa pengaturan `DB_*`.

## 5. Google OAuth, migration dan seed

1. Di Google Cloud Console, pilih/buat OAuth client jenis **Web application** untuk deployment. Isi authorized redirect URI persis seperti `GOOGLE_REDIRECT_URI`. Authorized JavaScript origin, bila diminta, adalah origin HTTPS Render.
2. Isi Client ID dan Client Secret di Render. Aplikasi tetap menolak akun di luar `@mail.unpad.ac.id`. Jika consent screen masih Testing, tambahkan akun kampus penguji yang diizinkan; kebijakan Google Workspace kampus dapat memerlukan izin administrator.
3. Gunakan `RUN_MIGRATIONS=true`. Startup menjalankan `php artisan migrate --force` sebelum web server dan scheduler aktif. Ini bukan `migrate:fresh`: data tidak dihapus. Tetap backup sebelum migration pada database yang sudah terisi.
4. Untuk demo baru, set `SEED_FACILITY_CATALOG=true` saat deploy pertama. Ini hanya menjalankan `FacilityCatalogSeeder`, tanpa membuat user dummy `test@example.com`. Setelah katalog masuk, ubah kembali menjadi `false` dan redeploy karena seeder dapat memperbarui atribut katalog.
5. Klik Deploy dan baca log. Jangan lanjut ke uji booking bila migration atau koneksi storage gagal.

## 6. Tetapkan admin

Login Google sekali dengan akun admin kampus agar user tercatat. Render Free tidak menyediakan shell/one-off jobs. Jalankan command admin dari PHP lokal dengan koneksi ke database cloud yang sama.

Salin `deploy/.env.production.example` ke **`backend/.env.production.local`** (diabaikan Git), isi APP_KEY, URL, Google, S3 dan koneksi DB yang sama melalui editor lokal. Jangan menimpa `.env` development. Jangan gunakan variabel DB development/test yang tertinggal di terminal. Pastikan tidak ada config cache lokal yang menimpa environment file:

```powershell
# Dalam backend/, hapus cache konfigurasi lokal jika pernah dibuat.
php artisan config:clear
php artisan --env=production.local tinker
```

Di Tinker, lihat ID fasilitas lalu keluar:

```php
App\Models\Facility::query()->get(['id', 'name'])->toArray();
exit;
```

Jalankan dengan email kampus dan UUID fasilitas yang benar:

```powershell
php artisan --env=production.local petak:provision-admin admin@mail.unpad.ac.id UUID_FASILITAS
```

Command meminta konfirmasi, hanya menerima user Google aktif, dan membatasi admin pada fasilitas yang diberikan. Jangan membuat endpoint publik untuk command ini. Setelah selesai, hapus salinan secret lokal bila tidak dibutuhkan lagi.

## 7. Verifikasi deployment

- Landing `/`, login `/login`, halaman `/auth/error`, dan refresh deep link `/app/facilities` menampilkan React.
- `/api/v1/health` dan `/up` mengembalikan status sehat. Health liveness ini belum membuktikan DB/storage berfungsi.
- Login Google kampus berhasil; akun nonkampus ditolak; logout lalu akses API privat menghasilkan 401.
- Ajukan booking dengan PDF. User lain tidak bisa mengunduh atau preview proposal.
- Admin yang tepat dapat preview dan approve; admin di luar scope ditolak. Uji persetujuan bentrok menghasilkan 409 pada PostgreSQL sebenarnya.
- Unduh e-ticket PDF dan uji QR, pembatalan, notifikasi serta statusnya.
- Redeploy lalu unduh proposal yang sama: berkas harus tetap ada di Supabase. Bucket tetap privat; URL object publik tidak boleh memberikan file.
- Uji browser Chrome/Firefox/Safari dan tampilan 390/768/1280 px sebelum menyatakan siap digunakan.

## Scheduler, backup dan batas gratis

Supervisor menjalankan `schedule:work` bersama Apache. `bookings:complete-expired` berjalan setiap menit saat container aktif; saat Render tidur proses ikut berhenti. Setelah bangun, proses berikutnya menyelesaikan booking yang terlewat. Tidak ada jaminan transisi tepat waktu selama tidur. Untuk demo dapat dijalankan manual dari environment cloud lokal:

```powershell
php artisan --env=production.local bookings:complete-expired
```

Notifikasi saat ini disimpan sinkron di database; `QUEUE_CONNECTION=sync` tidak membutuhkan worker terpisah. Kalau kelak ada pekerjaan berat/antrean asinkron, sediakan worker yang sesuai.

Render Free tidur setelah 15 menit tanpa trafik dan memakai filesystem sementara. Supabase Free dapat pause setelah 1 minggu tidak aktif. Saat panduan ditulis, kuota Supabase adalah DB 500 MB dan file 1 GB; cek dashboard untuk kuota/ketentuan terbaru. Jangan gunakan Render Free PostgreSQL untuk data jangka panjang karena kedaluwarsa 30 hari. Referensi: [Render Free](https://render.com/docs/free), [Supabase pricing](https://supabase.com/pricing).

Sebelum data penting masuk, siapkan ekspor PostgreSQL terenkripsi dan salinan bucket privat di luar layanan. Free tier bukan pengganti backup. Uji pemulihan database bersama berkas dan APP_KEY. Rollback kode melalui versi deploy sebelumnya tidak otomatis membatalkan migration; gunakan migration kompatibel ke belakang dan rencana pemulihan tersendiri.

Data lokal tidak otomatis dipindahkan. Jika harus membawa booking/dokumen lama, rencanakan ekspor DB, transfer PDF ke bucket dengan path yang sama, perubahan `storage_disk` setelah transfer diverifikasi, dan pemakaian APP_KEY yang cocok sebelum mengalihkan trafik.
