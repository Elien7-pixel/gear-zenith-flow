import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { useBookings } from '@/hooks/useBookings';
import { 
  Loader2, 
  Plus, 
  ClipboardCheck, 
  Calendar, 
  Package, 
  FlaskConical,
  CheckCircle2,
  Clock,
  CalendarClock,
  ArrowRight
} from 'lucide-react';
import { useTestMode } from '@/hooks/useTestMode';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { addDays, isAfter, isBefore, parseISO } from 'date-fns';

export default function Dashboard() {
  const { user, role, loading } = useAuth();
  const { testMode, toggleTestMode } = useTestMode();
  const { data: bookings = [], isLoading } = useBookings();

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

  // Calculate stats based on role
  const now = new Date();
  const nextWeek = addDays(now, 7);

  const needsDateCount = bookings.filter(b => b.status === 'needs_confirmation').length;
  const approvedCount = bookings.filter(b => b.status === 'approved' || b.status === 'confirmed').length;
  const pendingCount = bookings.filter(b => b.status === 'pending_approval').length;
  const upcomingCount = bookings.filter(b => {
    if (!b.shoot_date) return false;
    const shootDate = parseISO(b.shoot_date);
    return (b.status === 'approved' || b.status === 'confirmed') && 
           isAfter(shootDate, now) && 
           isBefore(shootDate, nextWeek);
  }).length;

  const QuickActionCard = ({ 
    to, 
    icon: Icon, 
    title, 
    description, 
    highlight 
  }: { 
    to: string; 
    icon: React.ElementType; 
    title: string; 
    description?: string; 
    highlight?: boolean;
  }) => (
    <Link to={to} className="block">
      <Card className={`card-hover h-full group transition-all duration-300 ${highlight ? 'border-primary/40 bg-gradient-to-br from-primary/10 to-primary/5' : 'hover:border-primary/30'}`}>
        <CardContent className="p-8 flex flex-col items-center text-center">
          <div className={`p-4 rounded-2xl mb-5 ${highlight ? 'bg-primary/20' : 'bg-secondary'} group-hover:scale-110 transition-transform duration-300`}>
            <Icon className={`h-8 w-8 ${highlight ? 'text-primary' : 'text-muted-foreground group-hover:text-primary'} transition-colors`} />
          </div>
          <h3 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">{title}</h3>
          {description && <p className="text-sm text-muted-foreground mt-2">{description}</p>}
        </CardContent>
      </Card>
    </Link>
  );

  const StatCard = ({ 
    to, 
    icon: Icon, 
    label, 
    count, 
    color 
  }: { 
    to: string; 
    icon: React.ElementType; 
    label: string; 
    count: number; 
    color: string;
  }) => (
    <Link to={to} className="block">
      <Card className="card-hover group transition-all duration-300 hover:border-primary/30">
        <CardContent className="p-5 flex items-center gap-4">
          <div className={`p-3 rounded-xl ${color}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground truncate">{label}</p>
            <p className="text-2xl font-bold text-foreground">{count}</p>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
        </CardContent>
      </Card>
    </Link>
  );

  const getQuickActions = () => {
    const actions = [];
    
    if (role === 'content_creator') {
      actions.push(
        <QuickActionCard key="book" to="/book" icon={Plus} title="Book Gear" description="Request equipment for your shoot" highlight />,
        <QuickActionCard key="needs-date" to="/needs-confirmation" icon={ClipboardCheck} title="Needs Date" description="Bookings awaiting confirmation" />,
        <QuickActionCard key="calendar" to="/calendar" icon={Calendar} title="Calendar" description="View the schedule" />,
        <QuickActionCard key="approved" to="/past-bookings" icon={CheckCircle2} title="Approved Bookings" description="View your approved bookings" />
      );
    } else if (role === 'account_manager') {
      actions.push(
        <QuickActionCard key="approvals" to="/approvals" icon={ClipboardCheck} title="Pending Approvals" description="Review booking requests" highlight />,
        <QuickActionCard key="needs-date" to="/needs-confirmation" icon={CalendarClock} title="Needs Date" description="Bookings awaiting dates" />,
        <QuickActionCard key="calendar" to="/calendar" icon={Calendar} title="Calendar" description="View the schedule" />,
        <QuickActionCard key="approved" to="/past-bookings" icon={CheckCircle2} title="Approved Bookings" description="View approved bookings" />
      );
    } else if (role === 'admin') {
      actions.push(
        <QuickActionCard key="gear" to="/gear" icon={Package} title="Manage Gear" description="Edit equipment inventory" highlight />,
        <QuickActionCard key="approvals" to="/approvals" icon={ClipboardCheck} title="Pending Approvals" description="Review booking requests" />,
        <QuickActionCard key="needs-date" to="/needs-confirmation" icon={CalendarClock} title="Needs Date" description="Bookings awaiting dates" />,
        <QuickActionCard key="calendar" to="/calendar" icon={Calendar} title="Calendar" description="View the schedule" />,
        <QuickActionCard key="approved" to="/past-bookings" icon={CheckCircle2} title="Approved Bookings" description="View approved bookings" />
      );
      
      if (testMode) {
        actions.unshift(
          <QuickActionCard key="test-book" to="/book" icon={FlaskConical} title="Test Booking" description="Create a test booking" highlight />
        );
      }
    }
    
    return actions;
  };

  return (
    <DashboardLayout>
      <div className="space-y-10 animate-fade-in">
        {/* Header */}
        <div className="text-center py-4">
          <h1 className="text-4xl font-bold text-foreground mb-2">Welcome to Valhalla</h1>
          <p className="text-lg text-muted-foreground">Easy gear booking for the Zenith Group</p>
        </div>

        {/* Admin Test Mode Toggle */}
        {role === 'admin' && (
          <Card className="border-border/50 max-w-md mx-auto">
            <CardContent className="py-4 flex items-center justify-center gap-4">
              <FlaskConical className={`h-5 w-5 ${testMode ? 'text-primary' : 'text-muted-foreground'}`} />
              <div className="flex items-center gap-2">
                <Switch id="test-mode" checked={testMode} onCheckedChange={toggleTestMode} />
                <Label htmlFor="test-mode" className="cursor-pointer text-sm">Test Mode</Label>
              </div>
              {testMode && <Badge variant="confirmed" className="text-xs">Active</Badge>}
            </CardContent>
          </Card>
        )}

        {testMode && role === 'admin' && (
          <Card className="border-primary/30 bg-primary/5 max-w-md mx-auto">
            <CardContent className="py-4 flex items-center justify-center gap-3">
              <FlaskConical className="h-5 w-5 text-primary" />
              <div className="text-center">
                <p className="font-medium text-sm text-foreground">Test Mode Enabled</p>
                <p className="text-xs text-muted-foreground">Account Manager selection is optional.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <div>
          <h2 className="text-xl font-semibold mb-6 text-foreground">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {getQuickActions()}
          </div>
        </div>

        {/* Status Overview Strip */}
        <div>
          <h2 className="text-xl font-semibold mb-6 text-foreground">Your Work at a Glance</h2>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard 
                to="/needs-confirmation" 
                icon={CalendarClock} 
                label="Needs Date" 
                count={needsDateCount} 
                color="bg-status-pending/20 text-status-pending"
              />
              <StatCard 
                to="/past-bookings" 
                icon={CheckCircle2} 
                label="Approved Bookings" 
                count={approvedCount} 
                color="bg-status-approved/20 text-status-approved"
              />
              <StatCard 
                to="/approvals" 
                icon={Clock} 
                label="Pending Approval" 
                count={pendingCount} 
                color="bg-status-needsDate/20 text-status-needsDate"
              />
              <StatCard 
                to="/calendar" 
                icon={Calendar} 
                label="Upcoming (7 Days)" 
                count={upcomingCount} 
                color="bg-primary/20 text-primary"
              />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
