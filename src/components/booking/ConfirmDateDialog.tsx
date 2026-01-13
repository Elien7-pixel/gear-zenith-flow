import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { useConfirmDate } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface ConfirmDateDialogProps {
  bookingId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ConfirmDateDialog({ bookingId, open, onOpenChange }: ConfirmDateDialogProps) {
  const [date, setDate] = useState<Date>();
  const confirmMutation = useConfirmDate();

  const handleConfirm = async () => {
    if (!bookingId || !date) return;
    
    try {
      await confirmMutation.mutateAsync({ 
        bookingId, 
        date: date.toISOString() 
      });
      toast.success('Date confirmed!');
      onOpenChange(false);
      setDate(undefined);
    } catch (error) {
      toast.error('Failed to confirm date');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Confirm Shoot Date</DialogTitle>
        </DialogHeader>

        <div className="py-4 flex justify-center">
          <Calendar
            mode="single"
            selected={date}
            onSelect={setDate}
            disabled={(date) => date < new Date()}
            initialFocus
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleConfirm}
            disabled={!date || confirmMutation.isPending}
          >
            {confirmMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirm Date
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
