import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { LoadingState } from './components/ui';
import { AuthProvider } from './features/auth/AuthProvider';
import { RequireAuth, RequireRole } from './features/auth/RouteGuards';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { FacilityDetailPage } from './pages/FacilityDetailPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { AuthErrorPage, ForbiddenPage } from './pages/AuthStatusPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { CalendarPage } from './pages/CalendarPage';
import { BookingWizardPage } from './pages/BookingWizardPage';
import { BookingDetailPage, BookingHistoryPage, BookingSubmittedPage } from './pages/BookingPages';
import {
  AdminBookingDetailPage,
  AdminBookingsPage,
  AdminCampusEventsPage,
  AdminClosuresPage,
  AdminDashboardPage,
} from './pages/AdminPages';
import { NotificationsPage } from './pages/NotificationsPage';
import { ETicketPage, TicketVerificationPage } from './pages/TicketPages';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { ProfilePage } from './pages/ProfilePage';

const FacilityMapPage = lazy(() => import('./pages/FacilityMapPage').then(({ FacilityMapPage: page }) => ({
  default: page,
})));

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
            <Route path="tickets/verify/:token" element={<TicketVerificationPage />} />
            <Route element={<RequireAuth />}>
              <Route path="app" element={<HomePage />} />
              <Route path="app/facilities" element={<FacilitiesPage />} />
              <Route path="app/facilities/:facilityId" element={<FacilityDetailPage />} />
              <Route
                path="app/map"
                element={
                  <Suspense fallback={<LoadingState label="Memuat peta fasilitas..." />}>
                    <FacilityMapPage />
                  </Suspense>
                }
              />
              <Route path="app/calendar" element={<CalendarPage />} />
              <Route path="app/recommendations" element={<RecommendationsPage />} />
              <Route path="app/bookings/new" element={<BookingWizardPage />} />
              <Route path="app/bookings" element={<BookingHistoryPage />} />
              <Route path="app/bookings/:bookingId/submitted" element={<BookingSubmittedPage />} />
              <Route path="app/bookings/:bookingId/ticket" element={<ETicketPage />} />
              <Route path="app/bookings/:bookingId" element={<BookingDetailPage />} />
              <Route path="app/profile" element={<ProfilePage />} />
              <Route path="app/notifications" element={<NotificationsPage />} />
              <Route element={<RequireRole role="SARPRAS_ADMIN" />}>
                <Route path="admin" element={<AdminDashboardPage />} />
                <Route path="admin/bookings" element={<AdminBookingsPage />} />
                <Route path="admin/bookings/:bookingId" element={<AdminBookingDetailPage />} />
                <Route path="admin/events" element={<AdminCampusEventsPage />} />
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
