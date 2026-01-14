import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { TestModeProvider } from '@/hooks/useTestMode';
import { BookingDetailsModalProvider } from '@/components/booking/BookingDetailsModalProvider';
import { RequireAuth } from '@/components/auth/RequireAuth';
import Dashboard from './pages/Dashboard';
import Auth from './pages/Auth';
import BookGear from './pages/BookGear';
import Approvals from './pages/Approvals';
import NeedsConfirmation from './pages/NeedsConfirmation';
import PastBookings from './pages/PastBookings';
import CalendarPage from './pages/CalendarPage';
import RoleDebug from './pages/RoleDebug';
import Users from './pages/Users';
import GearManagement from './pages/GearManagement';
import Analytics from './pages/Analytics';
import NeedsInvoice from './pages/NeedsInvoice';
import NotFound from './pages/NotFound';

const queryClient = new QueryClient();

// App component with BookingDetailsModalProvider wrapping all routes
const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TestModeProvider>
        <TooltipProvider>
          <BookingDetailsModalProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                <Route path="/auth" element={<Auth />} />

              {/* Canonical dashboards */}
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="/dashboard/content-creator"
                element={
                  <RequireAuth allowedRoles={['content_creator', 'admin']}>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="/dashboard/account-manager"
                element={
                  <RequireAuth allowedRoles={['account_manager', 'admin']}>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="/dashboard/admin"
                element={
                  <RequireAuth allowedRoles={['admin']}>
                    <Dashboard />
                  </RequireAuth>
                }
              />

              {/* Backwards-compatible root */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />

              <Route
                path="/book"
                element={
                  <RequireAuth>
                    <BookGear />
                  </RequireAuth>
                }
              />
              <Route
                path="/approvals"
                element={
                  <RequireAuth>
                    <Approvals />
                  </RequireAuth>
                }
              />
              <Route
                path="/needs-confirmation"
                element={
                  <RequireAuth>
                    <NeedsConfirmation />
                  </RequireAuth>
                }
              />
              <Route
                path="/past-bookings"
                element={
                  <RequireAuth>
                    <PastBookings />
                  </RequireAuth>
                }
              />
              <Route
                path="/calendar"
                element={
                  <RequireAuth>
                    <CalendarPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/all-bookings"
                element={
                  <RequireAuth>
                    <PastBookings />
                  </RequireAuth>
                }
              />
              <Route
                path="/role-debug"
                element={
                  <RequireAuth allowedRoles={['admin']}>
                    <RoleDebug />
                  </RequireAuth>
                }
              />
              <Route
                path="/users"
                element={
                  <RequireAuth allowedRoles={['admin']}>
                    <Users />
                  </RequireAuth>
                }
              />

              {/* Existing placeholders */}
              <Route
                path="/gear"
                element={
                  <RequireAuth allowedRoles={['admin']}>
                    <GearManagement />
                  </RequireAuth>
                }
              />
              <Route
                path="/analytics"
                element={
                  <RequireAuth allowedRoles={['admin', 'account_manager']}>
                    <Analytics />
                  </RequireAuth>
                }
              />
              <Route
                path="/needs-invoice"
                element={
                  <RequireAuth allowedRoles={['admin']}>
                    <NeedsInvoice />
                  </RequireAuth>
                }
              />

              <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </BookingDetailsModalProvider>
        </TooltipProvider>
      </TestModeProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
