import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useBookingWithDetails, useApproveBooking, useDeclineBooking } from '@/hooks/useBookings';
import { DeclineReason, VAT_RATE } from '@/types/database';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Loader2, Check, X } from 'lucide-react';

interface ApprovalDialogProps {
  bookingId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const declineReasons: { value: DeclineReason; label: string }[] = [
  { value: 'no_budget', label: 'No Budget' },
  { value: 'out_of_budget', label: 'Out of Budget' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function ApprovalDialog({ bookingId, open, onOpenChange }: ApprovalDialogProps) {
  const { data: booking, isLoading } = useBookingWithDetails(bookingId || '');
  const approveMutation = useApproveBooking();
  const declineMutation = useDeclineBooking();
  
  const [showDeclineOptions, setShowDeclineOptions] = useState(false);
  const [selectedReason, setSelectedReason] = useState<DeclineReason>('no_budget');

  const handleApprove = async () => {
    if (!bookingId) return;
    try {
      await approveMutation.mutateAsync(bookingId);
      toast.success('Booking approved!');
      onOpenChange(false);
    } catch (error) {
      toast.error('Failed to approve booking');
    }
  };

  const handleDecline = async () => {
    if (!bookingId) return;
    try {
      await declineMutation.mutateAsync({ bookingId, reason: selectedReason });
      toast.success('Booking declined');
      onOpenChange(false);
      setShowDeclineOptions(false);
    } catch (error) {
      toast.error('Failed to decline booking');
    }
  };

  if (!bookingId || isLoading || !booking) {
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

  const totalExVat = booking.total_inc_vat ? booking.total_inc_vat / (1 + VAT_RATE) : 0;
  const vatAmount = booking.total_inc_vat ? booking.total_inc_vat - totalExVat : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Review Booking</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Client</span>
              <p className="font-medium">{booking.client}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Shoot Name</span>
              <p className="font-medium">{booking.shoot_name}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Job Bag</span>
              <p className="font-medium">{booking.track_number}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Duration</span>
              <p className="font-medium">{booking.shoot_duration === 'full_day' ? 'Full Day' : 'Half Day'}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Date</span>
              <p className="font-medium">
                {booking.shoot_date 
                  ? format(new Date(booking.shoot_date), 'PPP')
                  : 'To be confirmed'}
              </p>
            </div>
          </div>

          <Separator />

          <div>
            <h4 className="font-medium mb-2">Gear Summary</h4>
            <div className="space-y-1 text-sm">
              {booking.items?.map(item => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.gear?.name}</span>
                  <span className="text-muted-foreground">
                    {item.duration === 'full_day' ? 'Full' : 'Half'} - R{Number(item.price).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Pricing summary - Account Managers see this for approvals */}
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Subtotal (Ex VAT)</span>
              <span>R{totalExVat.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>VAT (15%)</span>
              <span>R{vatAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-semibold text-base">
              <span>Total (Inc VAT)</span>
              <span>R{booking.total_inc_vat?.toFixed(2)}</span>
            </div>
          </div>

          {showDeclineOptions && (
            <>
              <Separator />
              <div className="space-y-3">
                <Label>Decline Reason</Label>
                <RadioGroup
                  value={selectedReason}
                  onValueChange={(v) => setSelectedReason(v as DeclineReason)}
                >
                  {declineReasons.map(reason => (
                    <div key={reason.value} className="flex items-center space-x-2">
                      <RadioGroupItem value={reason.value} id={reason.value} />
                      <Label htmlFor={reason.value} className="cursor-pointer">{reason.label}</Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          {showDeclineOptions ? (
            <>
              <Button variant="outline" onClick={() => setShowDeclineOptions(false)}>
                Back
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleDecline}
                disabled={declineMutation.isPending}
              >
                {declineMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Decline
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setShowDeclineOptions(true)}>
                <X className="mr-2 h-4 w-4" />
                Decline
              </Button>
              <Button 
                onClick={handleApprove}
                disabled={approveMutation.isPending}
              >
                {approveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Check className="mr-2 h-4 w-4" />
                Approve
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
