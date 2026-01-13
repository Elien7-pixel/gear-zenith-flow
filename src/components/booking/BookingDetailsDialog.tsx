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

const statusConfig: Record<BookingStatus, { label: string; variant: 'pending' | 'approved' | 'declined' | 'needsDate' | 'confirmed' | 'completed' | 'secondary' }> = {
  pending_approval: { label: 'Pending Approval', variant: 'pending' },
  approved: { label: 'Approved', variant: 'approved' },
  declined: { label: 'Declined', variant: 'declined' },
  needs_confirmation: { label: 'Needs Date', variant: 'needsDate' },
  confirmed: { label: 'Confirmed', variant: 'confirmed' },
  completed: { label: 'Completed', variant: 'completed' },
  cancelled: { label: 'Cancelled', variant: 'declined' },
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

  useEffect(() => {
    if (open && bookingId) {
      console.log('[OPEN_BOOKING_DETAILS]', bookingId);
    }
  }, [open, bookingId]);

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
    async function fetchNames() {
      if (!booking) return;
      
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
        <DialogContent className="sm:max-w-[550px]">
          <div className="flex flex-col items-center justify-center py-12 gap-4">
            <div className="p-4 rounded-full bg-primary/10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
            <p className="text-sm text-muted-foreground">Loading booking details...</p>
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
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
            <AlertTriangle className="h-4 w-4" />
            <div>
              <AlertTitle>Could not load booking</AlertTitle>
              <AlertDescription>
                <p className="mt-1">{loadError}</p>
                <p className="mt-2 text-muted-foreground">You may not have permission to view this booking.</p>
                <p className="mt-2 text-xs text-muted-foreground/70">Booking ID: {bookingId}</p>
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
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
            <AlertTriangle className="h-4 w-4" />
            <div>
              <AlertTitle>Booking not found</AlertTitle>
              <AlertDescription>
                <p className="mt-1">This booking could not be found, or you do not have permission to view it.</p>
                <p className="mt-2 text-xs text-muted-foreground/70">Booking ID: {bookingId}</p>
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
      <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
        <DialogHeader className="pb-2">
          <div className="flex items-center gap-3 flex-wrap">
            <DialogTitle className="text-xl">{booking.shoot_name}</DialogTitle>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Core booking details */}
          <div className="grid grid-cols-2 gap-4">
            <DetailItem icon={User} label="Content Creator" value={creatorName || 'Loading...'} />
            <DetailItem icon={User} label="Account Manager" value={accountManagerName || 'N/A'} />
            <DetailItem icon={Building} label="Client" value={booking.client} />
            <DetailItem icon={Hash} label="Job Bag" value={booking.track_number} />
            <DetailItem 
              icon={Calendar} 
              label="Shoot Date" 
              value={booking.shoot_date ? format(new Date(booking.shoot_date), 'PPP') : 'To be confirmed'} 
            />
            <DetailItem 
              icon={Clock} 
              label="Duration" 
              value={booking.shoot_duration === 'full_day' ? 'Full Day (6 hours)' : 'Half Day (3 hours)'} 
            />
          </div>

          <Separator className="bg-border/50" />

          {/* Gear list */}
          <div>
            <h4 className="font-semibold mb-4 flex items-center gap-2 text-foreground">
              <Package className="h-4 w-4 text-primary" />
              Gear List
            </h4>
            <div className="space-y-2">
              {booking.items?.map(item => (
                <div key={item.id} className="flex justify-between items-center text-sm p-3 bg-secondary/30 rounded-lg border border-border/30">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{item.gear?.name}</span>
                    {item.gear?.is_bundle && (
                      <Badge variant="outline" className="text-xs">Bundle</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-muted-foreground">
                    <span className="text-xs">{item.duration === 'full_day' ? 'Full Day' : 'Half Day'}</span>
                    {showPrice && (
                      <span className="font-medium text-primary">R{Number(item.price).toFixed(2)}</span>
                    )}
                  </div>
                </div>
              ))}
              {(!booking.items || booking.items.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-6">No gear items</p>
              )}
            </div>
          </div>

          {/* Pricing summary */}
          {showPrice && booking.total_inc_vat && (
            <>
              <Separator className="bg-border/50" />
              <div className="space-y-3 bg-secondary/20 rounded-xl p-4 border border-border/30">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal (Ex VAT)</span>
                  <span className="text-foreground">R{totalExVat.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>VAT (15%)</span>
                  <span>R{vatAmount.toFixed(2)}</span>
                </div>
                <Separator className="bg-border/30" />
                <div className="flex justify-between font-semibold text-base">
                  <span className="text-foreground">Total (Inc VAT)</span>
                  <span className="text-primary">R{booking.total_inc_vat.toFixed(2)}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DetailItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 p-3 bg-secondary/20 rounded-lg border border-border/30">
      <Icon className="h-4 w-4 mt-0.5 text-primary/70" />
      <div className="flex-1 min-w-0">
        <span className="text-xs text-muted-foreground block">{label}</span>
        <p className="font-medium text-sm text-foreground truncate">{value}</p>
      </div>
    </div>
  );
}
