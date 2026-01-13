import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { TestModeProvider } from "@/hooks/useTestMode";
import Dashboard from "./pages/Dashboard";
import Auth from "./pages/Auth";
import BookGear from "./pages/BookGear";
import Approvals from "./pages/Approvals";
import NeedsConfirmation from "./pages/NeedsConfirmation";
import PastBookings from "./pages/PastBookings";
import CalendarPage from "./pages/CalendarPage";
import RoleDebug from "./pages/RoleDebug";
import Users from "./pages/Users";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TestModeProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/book" element={<BookGear />} />
              <Route path="/approvals" element={<Approvals />} />
              <Route path="/needs-confirmation" element={<NeedsConfirmation />} />
              <Route path="/past-bookings" element={<PastBookings />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/all-bookings" element={<PastBookings />} />
              <Route path="/role-debug" element={<RoleDebug />} />
              <Route path="/users" element={<Users />} />
              <Route path="/gear" element={<Dashboard />} />
              <Route path="/analytics" element={<Dashboard />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </TestModeProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
