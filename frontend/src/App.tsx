import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { PlaceholderPage } from './pages/PlaceholderPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="app" element={<HomePage />} />
          <Route
            path="login"
            element={
              <PlaceholderPage
                title="Masuk ke PetaK"
                description="Masuk dengan Google Unpad akan tersedia setelah integrasi autentikasi pada Sprint 3."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="auth/error"
            element={
              <PlaceholderPage
                title="Autentikasi belum tersedia"
                description="Alur autentikasi belum diaktifkan pada Sprint 1."
                status="Belum aktif"
              />
            }
          />
          <Route
            path="app/facilities"
            element={
              <PlaceholderPage
                title="Pencarian fasilitas"
                description="Katalog fasilitas akan terhubung ke API pada Sprint 2. Belum ada data fasilitas yang ditampilkan."
                status="Menunggu API"
              />
            }
          />
          <Route
            path="app/facilities/:facilityId"
            element={
              <PlaceholderPage
                title="Detail fasilitas"
                description="Detail dan ketersediaan fasilitas akan tersedia setelah katalog dan API selesai."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/map"
            element={
              <PlaceholderPage
                title="Peta fasilitas"
                description="Peta akan menggunakan koordinat fasilitas terverifikasi dari API. Lokasi tidak akan dibuat-buat."
                status="Menunggu data"
              />
            }
          />
          <Route
            path="app/calendar"
            element={
              <PlaceholderPage
                title="Kalender"
                description="Informasi ketersediaan akan dihubungkan ke API pada sprint berikutnya."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/recommendations"
            element={
              <PlaceholderPage
                title="Rekomendasi fasilitas"
                description="Rekomendasi membutuhkan data fasilitas dan ketersediaan dari API."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/bookings/new"
            element={
              <PlaceholderPage
                title="Ajukan peminjaman"
                description="Formulir dan alur pengajuan belum termasuk shell visual Sprint 1."
                status="Di luar Sprint 1"
              />
            }
          />
          <Route
            path="app/bookings"
            element={
              <PlaceholderPage
                title="Riwayat peminjaman"
                description="Riwayat akan menampilkan data milik pengguna setelah autentikasi dan API tersedia."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/bookings/:bookingId/submitted"
            element={
              <PlaceholderPage
                title="Pengajuan"
                description="Status pengajuan akan ditampilkan setelah integrasi booking tersedia."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/bookings/:bookingId/ticket"
            element={
              <PlaceholderPage
                title="E-ticket"
                description="E-ticket hanya akan ditampilkan untuk peminjaman yang telah disetujui."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/bookings/:bookingId"
            element={
              <PlaceholderPage
                title="Detail peminjaman"
                description="Status dan detail peminjaman belum tersedia pada Sprint 1."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/profile"
            element={
              <PlaceholderPage
                title="Profil"
                description="Informasi profil akan diambil dari sesi Google Unpad setelah autentikasi tersedia."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="app/notifications"
            element={
              <PlaceholderPage
                title="Notifikasi"
                description="Notifikasi akan tersedia setelah integrasi API."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="admin"
            element={
              <PlaceholderPage
                title="Dashboard Sarpras"
                description="Dashboard admin membutuhkan autentikasi dan otorisasi backend."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="admin/bookings"
            element={
              <PlaceholderPage
                title="Antrean peminjaman"
                description="Antrean admin memerlukan otorisasi dan API."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="admin/bookings/:bookingId"
            element={
              <PlaceholderPage
                title="Tinjau peminjaman"
                description="Tinjauan dokumen dan keputusan admin belum tersedia."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="admin/facilities"
            element={
              <PlaceholderPage
                title="Kelola fasilitas"
                description="Pengelolaan fasilitas belum tersedia pada Sprint 1."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="admin/closures"
            element={
              <PlaceholderPage
                title="Jadwal penutupan"
                description="Pengelolaan penutupan fasilitas membutuhkan API admin."
                status="Direncanakan"
              />
            }
          />
          <Route
            path="*"
            element={
              <PlaceholderPage
                title="Halaman tidak ditemukan"
                description="Alamat yang dibuka tidak tersedia."
                status="404"
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
