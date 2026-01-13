import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useBookings } from '@/hooks/useBookings';
import { BookingCard } from '@/components/booking/BookingCard';
import { EditBookingDialog } from '@/components/booking/EditBookingDialog';
import { BookingDetailsDialog } from '@/components/booking/BookingDetailsDialog';
import { Loader2, Plus, ClipboardCheck, Calendar, Package, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTestMode } from '@/hooks/useTestMode';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

export default function Dashboard() {
  const { user, role, loading } = useAuth();
  const { testMode, toggleTestMode } = useTestMode();
  const { data: recentBookings = [], isLoading } = useBookings();
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [viewingBookingId, setViewingBookingId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (!role) {
    return <Navigate to="/auth" replace />;
  }

  const getRoleTitle = () => {
    switch (role) {
      case 'content_creator': return 'Content Creator';
      case 'account_manager': return 'Account Manager';
      case 'admin': return 'Administrator';
    }
  };

  const getQuickActions = () => {
    switch (role) {
      case 'content_creator':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link to="/book">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <Plus className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">Book Gear</p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/needs-confirmation">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <ClipboardCheck className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">Needs Date</p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/calendar">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <Calendar className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">View Calendar</p>
                </CardContent>
              </Card>
            </Link>
          </div>
        );
      case 'account_manager':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link to="/approvals">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <ClipboardCheck className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">Pending Approvals</p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/calendar">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <Calendar className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">View Calendar</p>
                </CardContent>
              </Card>
            </Link>
          </div>
        );
      case 'admin':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            {testMode && (
              <Link to="/book">
                <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full border-dashed border-2">
                  <CardContent className="pt-6 text-center">
                    <FlaskConical className="h-8 w-8 mx-auto mb-2 text-primary" />
                    <p className="font-medium">Test Booking</p>
                  </CardContent>
                </Card>
              </Link>
            )}
            <Link to="/all-bookings">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <ClipboardCheck className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">All Bookings</p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/gear">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <Package className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">Gear Management</p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/calendar">
              <Card className="hover:bg-secondary/50 transition-colors cursor-pointer h-full">
                <CardContent className="pt-6 text-center">
                  <Calendar className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="font-medium">View Calendar</p>
                </CardContent>
              </Card>
            </Link>
          </div>
        );
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold">Welcome back</h1>
            <p className="text-muted-foreground mt-1">{getRoleTitle()} Dashboard</p>
          </div>
          
          {role === 'admin' && (
            <Card className="p-4">
              <div className="flex items-center gap-3">
                <FlaskConical className={`h-5 w-5 ${testMode ? 'text-primary' : 'text-muted-foreground'}`} />
                <div className="flex items-center gap-2">
                  <Switch
                    id="test-mode"
                    checked={testMode}
                    onCheckedChange={toggleTestMode}
                  />
                  <Label htmlFor="test-mode" className="cursor-pointer">
                    Test Mode
                  </Label>
                </div>
                {testMode && (
                  <Badge variant="outline" className="text-xs">Active</Badge>
                )}
              </div>
              {testMode && (
                <p className="text-xs text-muted-foreground mt-2">
                  Bookings can skip Account Manager approval
                </p>
              )}
            </Card>
          )}
        </div>

        {testMode && (
          <Card className="border-dashed border-2 bg-secondary/20">
            <CardContent className="py-4 flex items-center gap-3">
              <FlaskConical className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium text-sm">Test Mode Enabled</p>
                <p className="text-xs text-muted-foreground">
                  Account Manager selection is optional. Bookings will skip to "Needs Confirmation" status.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div>
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          {getQuickActions()}
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-4">Recent Bookings</h2>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : recentBookings.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No bookings yet
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentBookings.slice(0, 6).map(booking => (
                <BookingCard 
                  key={booking.id} 
                  booking={booking}
                  onClick={() => setViewingBookingId(booking.id)}
                  onEdit={() => setEditingBookingId(booking.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <BookingDetailsDialog
        bookingId={viewingBookingId}
        open={!!viewingBookingId}
        onOpenChange={(open) => !open && setViewingBookingId(null)}
      />

      <EditBookingDialog
        bookingId={editingBookingId}
        open={!!editingBookingId}
        onOpenChange={(open) => !open && setEditingBookingId(null)}
      />
    </DashboardLayout>
  );
}
