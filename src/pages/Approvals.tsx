import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useBookings } from '@/hooks/useBookings';
import { BookingCard } from '@/components/booking/BookingCard';
import { ApprovalDialog } from '@/components/booking/ApprovalDialog';
import { BookingDetailsDialog } from '@/components/booking/BookingDetailsDialog';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function Approvals() {
  const { user, role } = useAuth();
  const { data: pendingBookings = [], isLoading: pendingLoading } = useBookings('pending_approval');
  const { data: approvedBookings = [], isLoading: approvedLoading } = useBookings(['approved', 'confirmed', 'completed']);
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const [viewingBookingId, setViewingBookingId] = useState<string | null>(null);

  if (!user || role !== 'account_manager') {
    return <Navigate to="/" replace />;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Pending Approvals</h1>
          <p className="text-muted-foreground">Review and approve gear booking requests</p>
        </div>

        {pendingLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : pendingBookings.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No pending approvals
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingBookings.map(booking => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onClick={() => setSelectedBooking(booking.id)}
              />
            ))}
          </div>
        )}

        <ApprovalDialog
          bookingId={selectedBooking}
          open={!!selectedBooking}
          onOpenChange={(open) => !open && setSelectedBooking(null)}
        />

        <BookingDetailsDialog
          bookingId={viewingBookingId}
          open={!!viewingBookingId}
          onOpenChange={(open) => !open && setViewingBookingId(null)}
        />
      </div>
    </DashboardLayout>
  );
}
