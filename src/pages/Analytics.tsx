import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useStaffAnalytics } from '@/hooks/useStaffAnalytics';
import { useGearAnalytics } from '@/hooks/useGearAnalytics';
import { useFinancialAnalytics } from '@/hooks/useFinancialAnalytics';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StaffLeaderboard } from '@/components/analytics/StaffLeaderboard';
import { GearUtilization } from '@/components/analytics/GearUtilization';
import { FinancialsSection } from '@/components/analytics/FinancialsSection';
import { DateRangeFilter, DateRangePreset } from '@/components/analytics/DateRangeFilter';
import { 
  Loader2, BarChart3, CheckCircle2, Clock, CalendarClock, XCircle,
  Calendar, RefreshCw, AlertCircle
} from 'lucide-react';
import { subDays, startOfDay, endOfDay } from 'date-fns';

export default function Analytics() {
  const { user, role, loading: authLoading } = useAuth();
  const [datePreset, setDatePreset] = useState<DateRangePreset>('last30');
  const [dateRange, setDateRange] = useState<{ start: Date; end: Date } | undefined>({
    start: startOfDay(subDays(new Date(), 30)),
    end: endOfDay(new Date()),
  });

  const { data, isLoading, isError, error, refetch, canAccess, canViewFinancials } = useAnalytics(dateRange);
  const { data: staffData, isLoading: staffLoading } = useStaffAnalytics({ dateRange });
  const { data: gearData, isLoading: gearLoading } = useGearAnalytics({ dateRange });
  const { monthly, overall, isLoading: financialsLoading } = useFinancialAnalytics();

  const handleDateRangeChange = (preset: DateRangePreset, range: { start: Date; end: Date } | undefined) => {
    setDatePreset(preset);
    setDateRange(range);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;
  if (!canAccess) return <Navigate to="/dashboard" replace />;

  const StatCard = ({ icon: Icon, label, value, color }: { 
    icon: React.ElementType; label: string; value: number | string | null; color: string;
  }) => (
    <Card className="card-hover">
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl ${color}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground truncate">{label}</p>
            <p className="text-2xl font-bold text-foreground">{value ?? '—'}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <DashboardLayout>
      <div className="space-y-8 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Analytics</h1>
            <p className="text-muted-foreground mt-1">
              {role === 'admin' ? 'Complete overview of booking metrics' : 'Booking metrics overview'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <DateRangeFilter value={datePreset} onChange={handleDateRangeChange} />
            <Button variant="outline" onClick={() => refetch()} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Error State */}
        {isError && (
          <Card className="border-destructive/50 bg-destructive/10">
            <CardContent className="p-6 flex items-center gap-4">
              <AlertCircle className="h-6 w-6 text-destructive" />
              <div>
                <p className="font-medium text-foreground">Failed to load analytics</p>
                <p className="text-sm text-muted-foreground">
                  {error instanceof Error ? error.message : 'An unexpected error occurred'}
                </p>
              </div>
              <Button variant="outline" onClick={() => refetch()} className="ml-auto">Retry</Button>
            </CardContent>
          </Card>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i}><CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl skeleton-shimmer" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-20 rounded skeleton-shimmer" />
                    <div className="h-7 w-16 rounded skeleton-shimmer" />
                  </div>
                </div>
              </CardContent></Card>
            ))}
          </div>
        )}

        {/* Data Display */}
        {!isLoading && !isError && data && (
          <>
            {/* Booking Counts */}
            <div>
              <h2 className="text-lg font-semibold mb-4 text-foreground">Booking Overview</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <StatCard icon={BarChart3} label="Total Bookings" value={data.totalBookings} color="bg-primary/20 text-primary" />
                <StatCard icon={CheckCircle2} label="Approved" value={data.approvedCount} color="bg-status-approved/20 text-status-approved" />
                <StatCard icon={Clock} label="Pending Approval" value={data.pendingCount} color="bg-status-pending/20 text-status-pending" />
                <StatCard icon={CalendarClock} label="Needs Date" value={data.needsDateCount} color="bg-status-needsDate/20 text-status-needsDate" />
                <StatCard icon={XCircle} label="Declined" value={data.declinedCount} color="bg-destructive/20 text-destructive" />
                <StatCard icon={Calendar} label="Upcoming (7 Days)" value={data.upcomingNext7Days} color="bg-secondary text-secondary-foreground" />
              </div>
            </div>

            {/* Team Activity */}
            <div>
              <h2 className="text-lg font-semibold mb-4 text-foreground">Team Activity</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <StaffLeaderboard title="Account Managers" icon="am" data={staffData?.accountManagers || []} isLoading={staffLoading} />
                <StaffLeaderboard title="Content Creators" icon="cc" data={staffData?.contentCreators || []} isLoading={staffLoading} />
              </div>
            </div>

            {/* Gear Utilization */}
            <div>
              <h2 className="text-lg font-semibold mb-4 text-foreground">Gear Utilization</h2>
              <GearUtilization data={gearData || []} isLoading={gearLoading} />
            </div>

            {/* Financials (Admin Only) */}
            {canViewFinancials && (
              <div>
                <h2 className="text-lg font-semibold mb-4 text-foreground">Financials</h2>
                <FinancialsSection monthly={monthly} overall={overall} isLoading={financialsLoading} />
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
