import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Booking, BookingStatus } from '@/types/database';
import { Calendar, Building, Film, Hash } from 'lucide-react';
import { format } from 'date-fns';
import { BookingActions } from './BookingActions';
import { usePriceVisibility } from '@/hooks/usePriceVisibility';

interface BookingCardProps {
  booking: Booking;
  onClick?: () => void;
  showCreator?: boolean;
  onEdit?: () => void;
}

const statusConfig: Record<BookingStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending_approval: { label: 'Pending Approval', variant: 'secondary' },
  approved: { label: 'Approved', variant: 'default' },
  declined: { label: 'Declined', variant: 'destructive' },
  needs_confirmation: { label: 'Needs Date', variant: 'outline' },
  confirmed: { label: 'Confirmed', variant: 'default' },
  completed: { label: 'Completed', variant: 'secondary' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
};

export function BookingCard({ booking, onClick, showCreator, onEdit }: BookingCardProps) {
  const status = statusConfig[booking.status];
  const { showPrice } = usePriceVisibility();

  return (
    <Card 
      className={`transition-all ${onClick ? 'cursor-pointer hover:shadow-md hover:bg-secondary/20' : ''}`}
      onClick={onClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-medium flex-1">{booking.shoot_name}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={status.variant}>{status.label}</Badge>
            {onEdit && (
              <BookingActions booking={booking} onEdit={onEdit} />
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Building className="h-4 w-4" />
            <span className="truncate">{booking.client}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Hash className="h-4 w-4" />
            <span className="truncate">{booking.track_number}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Film className="h-4 w-4" />
            <span>{booking.shoot_duration === 'full_day' ? 'Full Day (6 hrs)' : 'Half Day (3 hrs)'}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              {booking.shoot_date 
                ? format(new Date(booking.shoot_date), 'MMM d, yyyy')
                : 'Date TBD'}
            </span>
          </div>
        </div>
        
        {showPrice && booking.total_inc_vat && (
          <div className="mt-3 pt-3 border-t border-border text-sm font-medium">
            Total: R{booking.total_inc_vat.toFixed(2)}
          </div>
        )}
        
        <div className={`${showPrice && booking.total_inc_vat ? 'mt-2' : 'mt-3 pt-3 border-t border-border'} text-xs text-muted-foreground`}>
          Created {format(new Date(booking.created_at), 'MMM d, yyyy')}
        </div>
      </CardContent>
    </Card>
  );
}
