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
import { CalendarPage } from './pages/CalendarPage';
import { BookingWizardPage } from './pages/BookingWizardPage';
import { BookingDetailPage, BookingHistoryPage, BookingSubmittedPage } from './pages/BookingPages';
import { AdminBookingDetailPage, AdminBookingsPage, AdminClosuresPage, AdminDashboardPage } from './pages/AdminPages';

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
              <Route path="app/calendar" element={<CalendarPage />} />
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
              <Route path="app/bookings/new" element={<BookingWizardPage />} />
              <Route path="app/bookings" element={<BookingHistoryPage />} />
              <Route path="app/bookings/:bookingId/submitted" element={<BookingSubmittedPage />} />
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
              <Route path="app/bookings/:bookingId" element={<BookingDetailPage />} />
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
                <Route path="admin" element={<AdminDashboardPage />} />
                <Route path="admin/bookings" element={<AdminBookingsPage />} />
                <Route path="admin/bookings/:bookingId" element={<AdminBookingDetailPage />} />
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
                <Route path="admin/closures" element={<AdminClosuresPage />} />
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
