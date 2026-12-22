# PetaK — Campus Facility Booking System

Sistem informasi ketersediaan dan pemesanan fasilitas kampus Universitas Padjadjaran.

## Tech Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **Backend:** Laravel REST API
- **Database:** PostgreSQL
- **Authentication:** Google OAuth/OIDC (restricted to @mail.unpad.ac.id)

## Prerequisites

- Node.js (LTS)
- npm
- PHP 8.2+
- Composer
- PostgreSQL 12+

## Local Development Setup

### 1. Database Setup

```bash
# Create database and user
psql -U postgres
CREATE DATABASE petak;
CREATE USER petak_local WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE petak TO petak_local;
\q
```

### 2. Backend Setup

```bash
cd backend
composer install
cp .env.example .env
# Edit .env with your database credentials
php artisan key:generate
php artisan migrate
php artisan serve
```

Backend akan berjalan di `http://localhost:8000`

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend akan berjalan di `http://localhost:5173`

## Verification

- Frontend: http://localhost:5173
- Backend health: http://localhost:8000/api/v1/health
- Google login and protected `/app/*` routes: see [local authentication setup](petak-docs/docs/delivery/local-setup.md)

Guests can explore the facility catalog, details, map, availability, calendar and recommendations. Booking, history, notifications and profile require a verified Google account ending exactly in `@mail.unpad.ac.id`. Admin pages also require the SARPRAS_ADMIN role. Local password login and public registration are not supported.

## Demo portofolio

Buka `/login` dan pilih **Demo Pengguna** atau **Demo Admin**. Buat pengajuan dengan data fiktif dan proposal contoh, lalu pilih **Beralih ke Admin** untuk meninjau pengajuan. Kembali ke pengguna untuk melihat notifikasi dan tiket. QR demo hanya memuat teks simulasi.

Data simulasi tersimpan di `sessionStorage` pada tab tersebut. **Keluar demo** menghapus data demo dan kembali ke situs biasa. Sesi Google yang sudah ada tetap aktif. Klien demo menangani permintaan data dan PDF secara lokal tanpa akses ke API Laravel atau Supabase.

Jalankan `npm run test:frontend` dengan Node 22.19+ untuk menguji pergantian peran, alur peminjaman, PDF, dan isolasi jaringan klien API.

## Project Structure

```
petak-unpad/
├── frontend/          # React SPA
├── backend/           # Laravel API
└── README.md
```

## Development Workflow

1. Read documentation in `petak-docs/` for development guidelines
2. Follow implementation plan sprint by sprint
3. Run tests before committing
4. Create focused commits per feature

## Available Scripts

### Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run lint` - Run ESLint
- `npm run test` - Run tests

### Backend
- `php artisan serve` - Start development server
- `php artisan test` - Run tests
- `composer lint` - Run PHP linter

## Deployment demo gratis

Panduan langkah demi langkah: [Render + Supabase](petak-docs/docs/delivery/render-supabase.md).
Deployment menggunakan satu layanan Docker untuk React dan Laravel, PostgreSQL Supabase,
dan bucket privat Supabase untuk proposal PDF. Template tersedia di
`deploy/.env.production.example`; semua secret diisi melalui pengaturan hosting.

## License

Educational project for Universitas Padjadjaran.
