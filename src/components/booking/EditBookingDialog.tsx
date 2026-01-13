import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useAccountManagers, useBookingWithDetails, useUpdateBooking } from '@/hooks/useBookings';
import { DurationType, Booking, GearSelection, BookingStatus } from '@/types/database';
import { CalendarIcon, FlaskConical, Loader2, AlertTriangle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useTestMode } from '@/hooks/useTestMode';
import { Badge } from '@/components/ui/badge';
import { GearSelector } from './GearSelector';
import { GearBasket } from './GearBasket';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/hooks/useAuth';

interface EditBookingDialogProps {
  bookingId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

// Which statuses can be edited
const EDITABLE_STATUSES: BookingStatus[] = ['pending_approval', 'needs_confirmation', 'declined', 'cancelled', 'approved', 'confirmed'];

// Which statuses require re-approval after edit
const REQUIRES_REAPPROVAL: BookingStatus[] = ['pending_approval'];

export function EditBookingDialog({ bookingId, open, onOpenChange, onSuccess }: EditBookingDialogProps) {
  const { data: booking, isLoading: bookingLoading } = useBookingWithDetails(bookingId || '');
  const { data: accountManagers = [] } = useAccountManagers();
  const { testMode } = useTestMode();
  const { role } = useAuth();
  const updateBooking = useUpdateBooking();
  
  const [step, setStep] = useState<'metadata' | 'gear'>('metadata');
  const [formData, setFormData] = useState({
    account_manager_id: '',
    client: '',
    shoot_name: '',
    track_number: '',
    shoot_date: undefined as Date | undefined,
    shoot_duration: 'full_day' as DurationType,
  });
  const [selections, setSelections] = useState<GearSelection[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Check if booking is locked (invoiced)
  const isLocked = booking?.xero_invoice_id != null;
  
  // Check if editable
  const isEditable = booking && EDITABLE_STATUSES.includes(booking.status) && !isLocked;
  
  // Check if this is a resubmit scenario
  const isResubmit = booking && (booking.status === 'declined' || booking.status === 'cancelled');

  // Reset form when booking changes
  useEffect(() => {
    if (booking) {
      setFormData({
        account_manager_id: booking.account_manager_id || '',
        client: booking.client,
        shoot_name: booking.shoot_name,
        track_number: booking.track_number,
        shoot_date: booking.shoot_date ? new Date(booking.shoot_date) : undefined,
        shoot_duration: booking.shoot_duration,
      });
      
      // Convert booking items to gear selections
      if (booking.items) {
        const gearSelections: GearSelection[] = booking.items
          .filter(item => item.gear)
          .map(item => ({
            gear: item.gear!,
            duration: item.duration,
          }));
        setSelections(gearSelections);
      }
      
      setStep('metadata');
    }
  }, [booking]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!testMode && !formData.account_manager_id) newErrors.account_manager_id = 'Required';
    if (!formData.client?.trim()) newErrors.client = 'Required';
    if (!formData.shoot_name?.trim()) newErrors.shoot_name = 'Required';
    if (!formData.track_number?.trim()) newErrors.track_number = 'Required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleContinueToGear = () => {
    if (validate()) {
      setStep('gear');
    }
  };

  const handleRemoveGear = (gearId: string) => {
    setSelections(selections.filter(s => s.gear.id !== gearId));
  };

  const handleSave = async () => {
    if (!booking || selections.length === 0) {
      toast.error('Please select at least one gear item');
      return;
    }

    try {
      await updateBooking.mutateAsync({
        bookingId: booking.id,
        data: {
          account_manager_id: testMode && !formData.account_manager_id ? null : formData.account_manager_id,
          client: formData.client,
          shoot_name: formData.shoot_name,
          track_number: formData.track_number,
          shoot_date: formData.shoot_date?.toISOString(),
          shoot_duration: formData.shoot_duration,
          gear_selections: selections,
        },
        isResubmit,
      });
      
      toast.success(isResubmit ? 'Booking resubmitted for approval!' : 'Booking updated successfully!');
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      toast.error('Failed to update booking');
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setStep('metadata');
    setErrors({});
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={cn("sm:max-w-[900px] max-h-[90vh] overflow-y-auto", step === 'gear' && 'sm:max-w-[1200px]')}>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>
              {isResubmit ? 'Resubmit Booking' : 'Edit Booking'}
            </DialogTitle>
            {testMode && (
              <Badge variant="outline" className="text-xs">
                <FlaskConical className="h-3 w-3 mr-1" />
                Test Mode
              </Badge>
            )}
          </div>
          <DialogDescription>
            {isResubmit 
              ? 'Modify and resubmit this booking for approval'
              : 'Update the booking details below'
            }
          </DialogDescription>
        </DialogHeader>
        
        {bookingLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : isLocked ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              This booking is locked because invoicing has started. Contact Admin.
            </AlertDescription>
          </Alert>
        ) : !isEditable ? (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              This booking cannot be edited in its current status.
            </AlertDescription>
          </Alert>
        ) : step === 'metadata' ? (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Account Manager {!testMode && '*'}</Label>
              <Select
                value={formData.account_manager_id}
                onValueChange={(value) => setFormData({ ...formData, account_manager_id: value })}
              >
                <SelectTrigger className={errors.account_manager_id ? 'border-destructive' : ''}>
                  <SelectValue placeholder={testMode ? "Optional in test mode" : "Select account manager"} />
                </SelectTrigger>
                <SelectContent>
                  {testMode && (
                    <SelectItem value="test-skip">
                      <span className="text-muted-foreground">Skip (Test Mode)</span>
                    </SelectItem>
                  )}
                  {accountManagers.map((manager) => (
                    <SelectItem key={manager.user_id} value={manager.user_id}>
                      {manager.first_name || manager.full_name || 'Unnamed Account Manager'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.account_manager_id && (
                <p className="text-sm text-destructive">{errors.account_manager_id}</p>
              )}
              {!testMode && accountManagers.length === 0 && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  No Account Managers found. Ask an Account Manager to sign up first.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Client *</Label>
              <Input
                value={formData.client}
                onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                placeholder="Client name"
                className={errors.client ? 'border-destructive' : ''}
              />
              {errors.client && <p className="text-sm text-destructive">{errors.client}</p>}
            </div>

            <div className="space-y-2">
              <Label>Shoot Name *</Label>
              <Input
                value={formData.shoot_name}
                onChange={(e) => setFormData({ ...formData, shoot_name: e.target.value })}
                placeholder="Shoot name"
                className={errors.shoot_name ? 'border-destructive' : ''}
              />
              {errors.shoot_name && <p className="text-sm text-destructive">{errors.shoot_name}</p>}
            </div>

            <div className="space-y-2">
              <Label>Track Number (Monday.com) *</Label>
              <Input
                value={formData.track_number}
                onChange={(e) => setFormData({ ...formData, track_number: e.target.value })}
                placeholder="Track number"
                className={errors.track_number ? 'border-destructive' : ''}
              />
              {errors.track_number && <p className="text-sm text-destructive">{errors.track_number}</p>}
            </div>

            <div className="space-y-2">
              <Label>Shoot Date (Optional)</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !formData.shoot_date && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.shoot_date ? format(formData.shoot_date, 'PPP') : 'Select date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={formData.shoot_date}
                    onSelect={(date) => setFormData({ ...formData, shoot_date: date })}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Shoot Duration *</Label>
              <RadioGroup
                value={formData.shoot_duration}
                onValueChange={(value) => setFormData({ ...formData, shoot_duration: value as DurationType })}
                className="flex gap-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="half_day" id="edit_half_day" />
                  <Label htmlFor="edit_half_day" className="cursor-pointer">Half Day (3 hours)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="full_day" id="edit_full_day" />
                  <Label htmlFor="edit_full_day" className="cursor-pointer">Full Day (4 hours)</Label>
                </div>
              </RadioGroup>
            </div>

            {isResubmit && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  This booking was {booking?.status}. Saving will resubmit it for approval.
                </AlertDescription>
              </Alert>
            )}
          </div>
        ) : (
          <div className="py-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <GearSelector
                  defaultDuration={formData.shoot_duration}
                  selections={selections}
                  onSelectionsChange={setSelections}
                />
              </div>
              <div>
                <GearBasket
                  selections={selections}
                  onRemove={handleRemoveGear}
                  onSubmit={handleSave}
                  isSubmitting={updateBooking.isPending}
                  submitLabel={isResubmit ? 'Resubmit Booking' : 'Save Changes'}
                  hidePricing={role === 'content_creator'}
                />
              </div>
            </div>
          </div>
        )}

        {isEditable && !isLocked && (
          <DialogFooter>
            {step === 'metadata' ? (
              <>
                <Button variant="outline" onClick={handleClose}>Cancel</Button>
                <Button onClick={handleContinueToGear}>Continue to Gear Selection</Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setStep('metadata')}>Back to Details</Button>
              </>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
