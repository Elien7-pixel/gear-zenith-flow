import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useAccountManagers } from '@/hooks/useBookings';
import { DurationType } from '@/types/database';
import { CalendarIcon, FlaskConical, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useTestMode } from '@/hooks/useTestMode';
import { Badge } from '@/components/ui/badge';

export interface BookingMetadata {
  account_manager_id: string | null;
  client: string;
  shoot_name: string;
  track_number: string;
  shoot_date?: Date;
  shoot_duration: DurationType;
}

interface BookingMetadataDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: BookingMetadata) => void;
}

export function BookingMetadataDialog({ open, onOpenChange, onSubmit }: BookingMetadataDialogProps) {
  const { data: accountManagers = [], refetch, isFetching, isError, error } = useAccountManagers();
  const { testMode } = useTestMode();
  const [formData, setFormData] = useState<Partial<BookingMetadata>>({
    shoot_duration: 'full_day',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      void refetch();
    }
  }, [open, refetch]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!testMode && !formData.account_manager_id) newErrors.account_manager_id = 'Required';
    if (!formData.client?.trim()) newErrors.client = 'Required';
    if (!formData.shoot_name?.trim()) newErrors.shoot_name = 'Required';
    if (!formData.track_number?.trim()) newErrors.track_number = 'Required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    // In test mode, set account_manager_id to null if not selected or if "test-skip" was chosen
    if (testMode && (!formData.account_manager_id || formData.account_manager_id === 'test-skip')) {
      formData.account_manager_id = null;
    }
    if (validate()) {
      onSubmit(formData as BookingMetadata);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>Booking Details</DialogTitle>
            {testMode && (
              <Badge variant="outline" className="text-xs">
                <FlaskConical className="h-3 w-3 mr-1" />
                Test Mode
              </Badge>
            )}
          </div>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Label>Account Manager {!testMode && '*'}</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
                <span className="sr-only">Refresh list</span>
              </Button>
            </div>
            <Select
              value={formData.account_manager_id || ''}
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
            {isError && (
              <p className="text-sm text-destructive">
                Failed to load Account Managers: {(error as any)?.message ?? 'Unknown error'}
              </p>
            )}
            {errors.account_manager_id && (
              <p className="text-sm text-destructive">{errors.account_manager_id}</p>
            )}
            {!testMode && accountManagers.length === 0 && !isError && (
              <p className="text-sm text-amber-600 dark:text-amber-400">
                No Account Managers found. Ask an Account Manager to sign up first.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Client *</Label>
            <Input
              value={formData.client || ''}
              onChange={(e) => setFormData({ ...formData, client: e.target.value })}
              placeholder="Client name"
              className={errors.client ? 'border-destructive' : ''}
            />
            {errors.client && <p className="text-sm text-destructive">{errors.client}</p>}
          </div>

          <div className="space-y-2">
            <Label>Shoot Name *</Label>
            <Input
              value={formData.shoot_name || ''}
              onChange={(e) => setFormData({ ...formData, shoot_name: e.target.value })}
              placeholder="Shoot name"
              className={errors.shoot_name ? 'border-destructive' : ''}
            />
            {errors.shoot_name && <p className="text-sm text-destructive">{errors.shoot_name}</p>}
          </div>

          <div className="space-y-2">
            <Label>Track Number (Monday.com) *</Label>
            <Input
              value={formData.track_number || ''}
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
                <RadioGroupItem value="half_day" id="half_day" />
                <Label htmlFor="half_day" className="cursor-pointer">Half Day (3 hours)</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="full_day" id="full_day" />
                <Label htmlFor="full_day" className="cursor-pointer">Full Day (4 hours)</Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit}>Continue to Gear Selection</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
