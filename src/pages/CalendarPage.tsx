import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useBookings } from '@/hooks/useBookings';
import { BookingDetailsDialog } from '@/components/booking/BookingDetailsDialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from 'date-fns';

export default function CalendarPage() {
  const { user } = useAuth();
  const { data: bookings = [], isLoading } = useBookings('confirmed');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const getBookingsForDay = (day: Date) => {
    return bookings.filter(b => b.shoot_date && isSameDay(new Date(b.shoot_date), day));
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Calendar</h1>
            <p className="text-muted-foreground">View confirmed bookings</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth(d => new Date(d.getFullYear(), d.getMonth() - 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-medium min-w-[140px] text-center">{format(currentMonth, 'MMMM yyyy')}</span>
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth(d => new Date(d.getFullYear(), d.getMonth() + 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="text-center text-sm font-medium text-muted-foreground py-2">
                {day}
              </div>
            ))}
            {Array.from({ length: monthStart.getDay() }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[100px]" />
            ))}
            {days.map(day => {
              const dayBookings = getBookingsForDay(day);
              return (
                <Card key={day.toISOString()} className="min-h-[100px]">
                  <CardContent className="p-2">
                    <div className="text-sm font-medium">{format(day, 'd')}</div>
                    <div className="mt-1 space-y-1">
                      {dayBookings.slice(0, 2).map(b => (
                        <Badge 
                          key={b.id} 
                          variant="secondary" 
                          className="text-xs w-full justify-start truncate cursor-pointer hover:bg-secondary"
                          onClick={() => setSelectedBookingId(b.id)}
                        >
                          {b.shoot_name}
                        </Badge>
                      ))}
                      {dayBookings.length > 2 && (
                        <span className="text-xs text-muted-foreground">+{dayBookings.length - 2} more</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <BookingDetailsDialog
        bookingId={selectedBookingId}
        open={!!selectedBookingId}
        onOpenChange={(open) => !open && setSelectedBookingId(null)}
        context="calendar"
      />
    </DashboardLayout>
  );
}
