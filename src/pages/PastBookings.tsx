import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useBookings } from '@/hooks/useBookings';
import { BookingCard } from '@/components/booking/BookingCard';
import { BookingDetailsDialog } from '@/components/booking/BookingDetailsDialog';
import { Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export default function PastBookings() {
  const { user } = useAuth();
  const { data: bookings = [], isLoading } = useBookings(['approved', 'completed', 'confirmed']);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Approved Bookings</h1>
          <p className="text-muted-foreground">View approved and completed bookings</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : bookings.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No approved bookings
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookings.map(booking => (
              <BookingCard 
                key={booking.id} 
                booking={booking} 
                onClick={() => setSelectedBookingId(booking.id)}
              />
            ))}
          </div>
        )}
      </div>

      <BookingDetailsDialog
        bookingId={selectedBookingId}
        open={!!selectedBookingId}
        onOpenChange={(open) => !open && setSelectedBookingId(null)}
      />
    </DashboardLayout>
  );
}
