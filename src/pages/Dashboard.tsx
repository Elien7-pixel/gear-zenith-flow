import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useBookings } from '@/hooks/useBookings';
import { BookingCard } from '@/components/booking/BookingCard';
import { EditBookingDialog } from '@/components/booking/EditBookingDialog';
import { useBookingDetailsModal } from '@/components/booking/BookingDetailsModalProvider';
import { Loader2, Plus, ClipboardCheck, Calendar, Package, FlaskConical, ArrowRight } from 'lucide-react';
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
  const { openBookingDetails } = useBookingDetailsModal();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 rounded-full bg-primary/10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (!role) return <Navigate to="/auth" replace />;

  const getRoleTitle = () => {
    switch (role) {
      case 'content_creator': return 'Content Creator';
      case 'account_manager': return 'Account Manager';
      case 'admin': return 'Administrator';
    }
  };

  const QuickActionCard = ({ to, icon: Icon, title, description, highlight }: { to: string; icon: React.ElementType; title: string; description?: string; highlight?: boolean }) => (
    <Link to={to}>
      <Card className={`card-hover h-full group ${highlight ? 'border-primary/30 bg-primary/5' : ''}`}>
        <CardContent className="pt-6">
          <div className={`p-3 rounded-xl w-fit mb-4 ${highlight ? 'bg-primary/20' : 'bg-secondary'} group-hover:scale-110 transition-transform`}>
            <Icon className={`h-6 w-6 ${highlight ? 'text-primary' : 'text-muted-foreground group-hover:text-primary'} transition-colors`} />
          </div>
          <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{title}</p>
          {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
        </CardContent>
      </Card>
    </Link>
  );

  const getQuickActions = () => {
    switch (role) {
      case 'content_creator':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <QuickActionCard to="/book" icon={Plus} title="Book Gear" description="Request equipment" highlight />
            <QuickActionCard to="/needs-confirmation" icon={ClipboardCheck} title="Needs Date" description="Pending confirmation" />
            <QuickActionCard to="/calendar" icon={Calendar} title="Calendar" description="View schedule" />
          </div>
        );
      case 'account_manager':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <QuickActionCard to="/approvals" icon={ClipboardCheck} title="Pending Approvals" description="Review requests" highlight />
            <QuickActionCard to="/calendar" icon={Calendar} title="Calendar" description="View schedule" />
          </div>
        );
      case 'admin':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {testMode && <QuickActionCard to="/book" icon={FlaskConical} title="Test Booking" description="Create test booking" highlight />}
            <QuickActionCard to="/all-bookings" icon={ClipboardCheck} title="All Bookings" description="View all bookings" />
            <QuickActionCard to="/gear" icon={Package} title="Manage Gear" description="Edit inventory" />
            <QuickActionCard to="/calendar" icon={Calendar} title="Calendar" description="View schedule" />
          </div>
        );
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8 animate-fade-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Welcome back</h1>
            <p className="text-muted-foreground mt-1">{getRoleTitle()} Dashboard</p>
          </div>
          
          {role === 'admin' && (
            <Card className="p-4 border-border/50">
              <div className="flex items-center gap-3">
                <FlaskConical className={`h-5 w-5 ${testMode ? 'text-primary' : 'text-muted-foreground'}`} />
                <div className="flex items-center gap-2">
                  <Switch id="test-mode" checked={testMode} onCheckedChange={toggleTestMode} />
                  <Label htmlFor="test-mode" className="cursor-pointer text-sm">Test Mode</Label>
                </div>
                {testMode && <Badge variant="confirmed" className="text-xs">Active</Badge>}
              </div>
            </Card>
          )}
        </div>

        {testMode && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="py-4 flex items-center gap-3">
              <FlaskConical className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium text-sm text-foreground">Test Mode Enabled</p>
                <p className="text-xs text-muted-foreground">Account Manager selection is optional.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <div>
          <h2 className="text-lg font-semibold mb-4 text-foreground">Quick Actions</h2>
          {getQuickActions()}
        </div>

        {/* Recent Bookings */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Recent Bookings</h2>
            {recentBookings.length > 0 && (
              <Link to="/past-bookings" className="text-sm text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : recentBookings.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center">
                <Package className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">No bookings yet</p>
                <p className="text-sm text-muted-foreground/70 mt-1">Create your first booking to get started</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentBookings.slice(0, 6).map(booking => (
                <BookingCard 
                  key={booking.id} 
                  booking={booking}
                  onClick={(bookingId) => openBookingDetails(bookingId)}
                  onEdit={() => setEditingBookingId(booking.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <EditBookingDialog
        bookingId={editingBookingId}
        open={!!editingBookingId}
        onOpenChange={(open) => !open && setEditingBookingId(null)}
      />
    </DashboardLayout>
  );
}
