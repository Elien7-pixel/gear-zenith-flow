import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { BookingMetadataDialog, BookingMetadata } from '@/components/booking/BookingMetadataDialog';
import { GearSelector } from '@/components/booking/GearSelector';
import { GearBasket } from '@/components/booking/GearBasket';
import { GearSelection } from '@/types/database';
import { useCreateBooking } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export default function BookGear() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [showMetadataDialog, setShowMetadataDialog] = useState(true);
  const [metadata, setMetadata] = useState<BookingMetadata | null>(null);
  const [selections, setSelections] = useState<GearSelection[]>([]);
  const createBooking = useCreateBooking();

  if (!user || role !== 'content_creator') {
    return <Navigate to="/" replace />;
  }

  const handleMetadataSubmit = (data: BookingMetadata) => {
    setMetadata(data);
    setShowMetadataDialog(false);
  };

  const handleRemoveGear = (gearId: string) => {
    setSelections(selections.filter(s => s.gear.id !== gearId));
  };

  const handleSubmit = async () => {
    if (!metadata) return;

    try {
      await createBooking.mutateAsync({
        account_manager_id: metadata.account_manager_id,
        client: metadata.client,
        shoot_name: metadata.shoot_name,
        track_number: metadata.track_number,
        shoot_date: metadata.shoot_date?.toISOString(),
        shoot_duration: metadata.shoot_duration,
        gear_selections: selections,
      });
      toast.success('Booking submitted for approval!');
      navigate('/');
    } catch (error) {
      toast.error('Failed to create booking');
    }
  };

  return (
    <DashboardLayout>
      <BookingMetadataDialog
        open={showMetadataDialog}
        onOpenChange={(open) => {
          if (!open && !metadata) navigate('/');
          else setShowMetadataDialog(open);
        }}
        onSubmit={handleMetadataSubmit}
      />

      {metadata && (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Select Gear</h1>
              <p className="text-muted-foreground">
                {metadata.shoot_name} • {metadata.client}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <GearSelector
                defaultDuration={metadata.shoot_duration}
                selections={selections}
                onSelectionsChange={setSelections}
              />
            </div>
            <div>
              <GearBasket
                selections={selections}
                onRemove={handleRemoveGear}
                onSubmit={handleSubmit}
                isSubmitting={createBooking.isPending}
              />
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
