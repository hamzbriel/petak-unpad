import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AuthProvider } from './features/auth/AuthProvider';
import { RequireAuth, RequireRole } from './features/auth/RouteGuards';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { FacilityDetailPage } from './pages/FacilityDetailPage';
import { FacilityMapPage } from './pages/FacilityMapPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { AuthErrorPage, ForbiddenPage } from './pages/AuthStatusPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route path="auth/error" element={<AuthErrorPage />} />
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="forbidden" element={<ForbiddenPage />} />
            <Route element={<RequireAuth />}>
              <Route path="app" element={<HomePage />} />
              <Route path="app/facilities" element={<FacilitiesPage />} />
              <Route path="app/facilities/:facilityId" element={<FacilityDetailPage />} />
              <Route path="app/map" element={<FacilityMapPage />} />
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
                    description="Formulir dan alur pengajuan belum termasuk Sprint 3."
                    status="Di luar Sprint 3"
                  />
                }
              />
              <Route
                path="app/bookings"
                element={
                  <PlaceholderPage
                    title="Riwayat peminjaman"
                    description="Riwayat akan menampilkan data milik pengguna setelah fitur booking tersedia."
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
                    description="Status dan detail peminjaman belum tersedia pada Sprint 3."
                    status="Direncanakan"
                  />
                }
              />
              <Route
                path="app/profile"
                element={
                  <PlaceholderPage
                    title="Profil"
                    description="Informasi profil berasal dari sesi Google Unpad."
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
              <Route element={<RequireRole role="SARPRAS_ADMIN" />}>
                <Route
                  path="admin"
                  element={
                    <PlaceholderPage
                      title="Dashboard Sarpras"
                      description="Dashboard memerlukan endpoint administrasi pada sprint berikutnya."
                      status="Direncanakan"
                    />
                  }
                />
                <Route
                  path="admin/bookings"
                  element={
                    <PlaceholderPage
                      title="Antrean peminjaman"
                      description="Antrean admin memerlukan API booking."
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
                      description="Pengelolaan fasilitas belum tersedia pada sprint ini."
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
              </Route>
            </Route>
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
    </AuthProvider>
  );
}

export default App;
