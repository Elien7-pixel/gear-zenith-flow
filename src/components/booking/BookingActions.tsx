import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Booking, BookingStatus } from '@/types/database';
import { useAuth } from '@/hooks/useAuth';
import { useDeleteBooking } from '@/hooks/useBookings';
import { toast } from 'sonner';

interface BookingActionsProps {
  booking: Booking;
  onEdit: () => void;
}

// Which statuses can be deleted
const DELETABLE_STATUSES: BookingStatus[] = ['pending_approval', 'needs_confirmation', 'declined', 'cancelled'];

export function BookingActions({ booking, onEdit }: BookingActionsProps) {
  const { user, role } = useAuth();
  const deleteBooking = useDeleteBooking();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Check permissions
  const isCreator = user?.id === booking.creator_id;
  const isAdmin = role === 'admin';
  const canEdit = (isCreator || isAdmin) && !booking.xero_invoice_id;
  const canDelete = (isCreator || isAdmin) && DELETABLE_STATUSES.includes(booking.status) && !booking.xero_invoice_id;

  if (!canEdit && !canDelete) return null;

  const handleDelete = async () => {
    try {
      await deleteBooking.mutateAsync(booking.id);
      toast.success('Booking deleted successfully');
      setShowDeleteDialog(false);
    } catch (error) {
      toast.error('Failed to delete booking');
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
            <MoreHorizontal className="h-4 w-4" />
            <span className="sr-only">Actions</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          {canEdit && (
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem 
              onClick={() => setShowDeleteDialog(true)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Booking</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this booking? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteBooking.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
