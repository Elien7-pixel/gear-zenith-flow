import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useBookings } from '@/hooks/useBookings';
import { BookingCard } from '@/components/booking/BookingCard';
import { ConfirmDateDialog } from '@/components/booking/ConfirmDateDialog';
import { EditBookingDialog } from '@/components/booking/EditBookingDialog';
import { BookingDetailsDialog } from '@/components/booking/BookingDetailsDialog';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export default function NeedsConfirmation() {
  const { user, role } = useAuth();
  const { data: bookings = [], isLoading } = useBookings('needs_confirmation');
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [viewingBookingId, setViewingBookingId] = useState<string | null>(null);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Content Creators can confirm dates, others can just view
  const isContentCreator = role === 'content_creator';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Needs Date</h1>
          <p className="text-muted-foreground">Bookings waiting for date confirmation</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : bookings.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No bookings need confirmation
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookings.map(booking => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onClick={() => isContentCreator ? setSelectedBooking(booking.id) : setViewingBookingId(booking.id)}
                onEdit={() => setEditingBookingId(booking.id)}
              />
            ))}
          </div>
        )}

        {/* Content Creator can confirm dates */}
        <ConfirmDateDialog
          bookingId={selectedBooking}
          open={!!selectedBooking}
          onOpenChange={(open) => !open && setSelectedBooking(null)}
        />

        {/* View booking details for non-CC roles */}
        <BookingDetailsDialog
          bookingId={viewingBookingId}
          open={!!viewingBookingId}
          onOpenChange={(open) => !open && setViewingBookingId(null)}
        />

        <EditBookingDialog
          bookingId={editingBookingId}
          open={!!editingBookingId}
          onOpenChange={(open) => !open && setEditingBookingId(null)}
        />
      </div>
    </DashboardLayout>
  );
}
