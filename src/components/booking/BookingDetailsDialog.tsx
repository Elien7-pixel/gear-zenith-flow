import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useBookingWithDetails } from '@/hooks/useBookings';
import { usePriceVisibility } from '@/hooks/usePriceVisibility';
import { BookingStatus, VAT_RATE } from '@/types/database';
import { format } from 'date-fns';
import { Loader2, Calendar, User, Building, Hash, Clock, Package, AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface BookingDetailsDialogProps {
  bookingId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context?: 'default' | 'calendar';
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

export function BookingDetailsDialog({ bookingId, open, onOpenChange, context = 'default' }: BookingDetailsDialogProps) {
  const { data: booking, isLoading, error } = useBookingWithDetails(bookingId || '');
  const { showPrice } = usePriceVisibility(context);
  const [creatorName, setCreatorName] = useState<string>('');
  const [accountManagerName, setAccountManagerName] = useState<string>('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const getReadableError = (err: unknown): string => {
    if (!err) return 'Unknown error';
    if (typeof err === 'string') return err;
    if (err instanceof Error) return err.message;
    const anyErr = err as any;
    return anyErr?.message || anyErr?.error_description || anyErr?.hint || JSON.stringify(anyErr);
  };

  // Diagnostics: open event
  useEffect(() => {
    if (open && bookingId) {
      console.log('[OPEN_BOOKING_DETAILS]', bookingId);
    }
  }, [open, bookingId]);

  // Diagnostics + visible errors
  useEffect(() => {
    if (!open || !bookingId) return;

    if (error) {
      console.error('[FETCH_BOOKING_ERROR]', error);
      setLoadError(getReadableError(error));
      return;
    }

    setLoadError(null);
  }, [open, bookingId, error]);

  useEffect(() => {
    if (open && bookingId && booking) {
      console.log('[FETCH_BOOKING_SUCCESS]', booking);
    }
  }, [open, bookingId, booking]);

  useEffect(() => {
    async function fetchNames() {
      if (!booking) return;
      
      // Fetch creator name
      if (booking.creator_id) {
        const { data: creatorProfile } = await supabase
          .from('profiles')
          .select('first_name, full_name')
          .eq('user_id', booking.creator_id)
          .maybeSingle();
        if (creatorProfile) {
          setCreatorName(creatorProfile.first_name || creatorProfile.full_name || 'Unknown');
        }
      }
      
      // Fetch account manager name
      if (booking.account_manager_id) {
        const { data: amProfile } = await supabase
          .from('profiles')
          .select('first_name, full_name')
          .eq('user_id', booking.account_manager_id)
          .maybeSingle();
        if (amProfile) {
          setAccountManagerName(amProfile.first_name || amProfile.full_name || 'Unknown');
        }
      }
    }
    
    if (open && booking) {
      fetchNames();
    }
  }, [booking, open]);

  // Always open the modal when requested, even if fetch fails
  if (!bookingId) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <Alert>
            <AlertDescription>No booking selected.</AlertDescription>
          </Alert>
        </DialogContent>
      </Dialog>
    );
  }

  if (isLoading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (loadError) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Booking Details</DialogTitle>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <div>
              <AlertTitle>Could not load booking</AlertTitle>
              <AlertDescription>
                <p>{loadError}</p>
                <p className="mt-2">You may not have permission to view this booking.</p>
                <p className="mt-2 text-xs text-muted-foreground">Booking ID: {bookingId}</p>
              </AlertDescription>
            </div>
          </Alert>
        </DialogContent>
      </Dialog>
    );
  }

  if (!booking) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Booking Details</DialogTitle>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <div>
              <AlertTitle>Booking not found</AlertTitle>
              <AlertDescription>
                <p>This booking could not be found, or you do not have permission to view it.</p>
                <p className="mt-2 text-xs text-muted-foreground">Booking ID: {bookingId}</p>
              </AlertDescription>
            </div>
          </Alert>
        </DialogContent>
      </Dialog>
    );
  }

  const status = statusConfig[booking.status];
  const totalExVat = booking.total_inc_vat ? booking.total_inc_vat / (1 + VAT_RATE) : 0;
  const vatAmount = booking.total_inc_vat ? booking.total_inc_vat - totalExVat : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <DialogTitle>{booking.shoot_name}</DialogTitle>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Core booking details */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-start gap-2">
              <User className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground block">Content Creator</span>
                <p className="font-medium">{creatorName || 'Loading...'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <User className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground block">Account Manager</span>
                <p className="font-medium">{accountManagerName || 'N/A'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Building className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground block">Client</span>
                <p className="font-medium">{booking.client}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Hash className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground block">Job Bag</span>
                <p className="font-medium">{booking.track_number}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Calendar className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground block">Shoot Date</span>
                <p className="font-medium">
                  {booking.shoot_date 
                    ? format(new Date(booking.shoot_date), 'PPP')
                    : 'To be confirmed'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="h-4 w-4 mt-0.5 text-muted-foreground" />
              <div>
                <span className="text-muted-foreground block">Duration</span>
                <p className="font-medium">
                  {booking.shoot_duration === 'full_day' ? 'Full Day (6 hours)' : 'Half Day (3 hours)'}
                </p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Gear list - always visible */}
          <div>
            <h4 className="font-medium mb-3 flex items-center gap-2">
              <Package className="h-4 w-4" />
              Gear List
            </h4>
            <div className="space-y-2">
              {booking.items?.map(item => (
                <div key={item.id} className="flex justify-between items-center text-sm p-2 bg-secondary/30 rounded-md">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.gear?.name}</span>
                    {item.gear?.is_bundle && (
                      <Badge variant="outline" className="text-xs">Bundle</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span>{item.duration === 'full_day' ? 'Full Day' : 'Half Day'}</span>
                    {showPrice && (
                      <span className="font-medium text-foreground">R{Number(item.price).toFixed(2)}</span>
                    )}
                  </div>
                </div>
              ))}
              {(!booking.items || booking.items.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-2">No gear items</p>
              )}
            </div>
          </div>

          {/* Pricing summary - only for authorized roles */}
          {showPrice && booking.total_inc_vat && (
            <>
              <Separator />
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal (Ex VAT)</span>
                  <span>R{totalExVat.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>VAT (15%)</span>
                  <span>R{vatAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold text-base pt-1 border-t">
                  <span>Total (Inc VAT)</span>
                  <span>R{booking.total_inc_vat.toFixed(2)}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
