import type { KeyboardEvent, MouseEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Booking, BookingStatus } from '@/types/database';
import { Calendar, Building, Film, Hash } from 'lucide-react';
import { format } from 'date-fns';
import { BookingActions } from './BookingActions';
import { usePriceVisibility } from '@/hooks/usePriceVisibility';
import { toast } from 'sonner';

interface BookingCardProps {
  booking: Booking;
  onClick?: (bookingId: string) => void;
  showCreator?: boolean;
  onEdit?: () => void;
}

const statusConfig: Record<BookingStatus, { label: string; variant: 'pending' | 'approved' | 'declined' | 'needsDate' | 'confirmed' | 'completed' | 'secondary' }> = {
  pending_approval: { label: 'Pending Approval', variant: 'pending' },
  approved: { label: 'Approved', variant: 'approved' },
  declined: { label: 'Declined', variant: 'declined' },
  needs_confirmation: { label: 'Needs Date', variant: 'needsDate' },
  confirmed: { label: 'Confirmed', variant: 'confirmed' },
  completed: { label: 'Completed', variant: 'completed' },
  cancelled: { label: 'Cancelled', variant: 'declined' },
};

export function BookingCard({ booking, onClick, showCreator, onEdit }: BookingCardProps) {
  const status = statusConfig[booking.status];
  const { showPrice } = usePriceVisibility();

  const resolvedBookingId = (booking as any).id ?? (booking as any).booking_id ?? (booking as any).booking_uuid;

  const openBooking = () => {
    if (!onClick) return;
    if (!resolvedBookingId) {
      console.error('[BOOKING_CARD_CLICK_NO_ID]', { booking });
      toast.error('Could not open booking (missing id)');
      return;
    }
    onClick(String(resolvedBookingId));
  };

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onClick) return;
    e.preventDefault();
    e.stopPropagation();
    openBooking();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      openBooking();
    }
  };

  return (
    <Card 
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`card-hover group ${onClick ? 'cursor-pointer hover:border-primary/30' : ''}`}
      onClick={onClick ? handleClick : undefined}
      onKeyDown={onClick ? handleKeyDown : undefined}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-semibold flex-1 group-hover:text-primary transition-colors">
            {booking.shoot_name}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={status.variant}>{status.label}</Badge>
            {onEdit && (
              <BookingActions booking={booking} onEdit={onEdit} />
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Building className="h-4 w-4 text-muted-foreground/70" />
            <span className="truncate">{booking.client}</span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Hash className="h-4 w-4 text-muted-foreground/70" />
            <span className="truncate">{booking.track_number}</span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Film className="h-4 w-4 text-muted-foreground/70" />
            <span>{booking.shoot_duration === 'full_day' ? 'Full Day' : 'Half Day'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Calendar className="h-4 w-4 text-muted-foreground/70" />
            <span>
              {booking.shoot_date 
                ? format(new Date(booking.shoot_date), 'MMM d, yyyy')
                : 'Date TBD'}
            </span>
          </div>
        </div>
        
        {showPrice && booking.total_inc_vat && (
          <div className="mt-4 pt-4 border-t border-border/50 flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="text-sm font-semibold text-primary">R{booking.total_inc_vat.toFixed(2)}</span>
          </div>
        )}
        
        <div className={`${showPrice && booking.total_inc_vat ? 'mt-3' : 'mt-4 pt-4 border-t border-border/50'} text-xs text-muted-foreground/70`}>
          Created {format(new Date(booking.created_at), 'MMM d, yyyy')}
        </div>
      </CardContent>
    </Card>
  );
}
