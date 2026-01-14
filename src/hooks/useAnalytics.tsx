import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { addDays, isAfter, isBefore, parseISO, startOfDay, endOfDay } from 'date-fns';

export interface AnalyticsData {
  totalBookings: number;
  approvedCount: number;
  pendingCount: number;
  needsDateCount: number;
  declinedCount: number;
  upcomingNext7Days: number;
  // Financial data (admin only)
  totalRevenue: number | null;
  avgBookingValue: number | null;
}

export function useAnalytics(dateRange?: { start: Date; end: Date }) {
  const { user, role } = useAuth();
  const canViewFinancials = role === 'admin';
  const canAccess = role === 'admin' || role === 'account_manager';

  const query = useQuery({
    queryKey: ['analytics', dateRange?.start?.toISOString(), dateRange?.end?.toISOString(), role],
    queryFn: async (): Promise<AnalyticsData> => {
      if (!canAccess) {
        console.warn('[useAnalytics] User does not have access to analytics');
        throw new Error('Access denied');
      }

      console.log('[useAnalytics] Fetching analytics data...');

      // Fetch all bookings - RLS will filter based on role
      const { data: bookings, error } = await supabase
        .from('bookings')
        .select('id, status, shoot_date, total_ex_vat, created_at');

      if (error) {
        console.error('[useAnalytics] Error fetching bookings:', error.message);
        throw error;
      }

      console.log('[useAnalytics] Fetched', bookings?.length ?? 0, 'bookings');

      const now = new Date();
      const nextWeek = addDays(now, 7);

      // Filter by date range if provided
      let filteredBookings = bookings ?? [];
      if (dateRange?.start && dateRange?.end) {
        filteredBookings = filteredBookings.filter(b => {
          const createdAt = parseISO(b.created_at);
          return isAfter(createdAt, startOfDay(dateRange.start)) && 
                 isBefore(createdAt, endOfDay(dateRange.end));
        });
      }

      // Calculate counts
      const totalBookings = filteredBookings.length;
      const approvedCount = filteredBookings.filter(b => 
        b.status === 'approved' || b.status === 'confirmed' || b.status === 'completed'
      ).length;
      const pendingCount = filteredBookings.filter(b => b.status === 'pending_approval').length;
      const needsDateCount = filteredBookings.filter(b => b.status === 'needs_confirmation').length;
      const declinedCount = filteredBookings.filter(b => b.status === 'declined').length;

      // Upcoming shoots in next 7 days
      const upcomingNext7Days = (bookings ?? []).filter(b => {
        if (!b.shoot_date) return false;
        const shootDate = parseISO(b.shoot_date);
        return (b.status === 'approved' || b.status === 'confirmed') && 
               isAfter(shootDate, now) && 
               isBefore(shootDate, nextWeek);
      }).length;

      // Financial calculations (admin only)
      let totalRevenue: number | null = null;
      let avgBookingValue: number | null = null;

      if (canViewFinancials) {
        const completedBookings = filteredBookings.filter(b => 
          b.status === 'approved' || b.status === 'confirmed' || b.status === 'completed'
        );
        
        const revenues = completedBookings
          .map(b => b.total_ex_vat)
          .filter((v): v is number => v !== null);
        
        if (revenues.length > 0) {
          totalRevenue = revenues.reduce((sum, v) => sum + v, 0);
          avgBookingValue = totalRevenue / revenues.length;
        }
      }

      return {
        totalBookings,
        approvedCount,
        pendingCount,
        needsDateCount,
        declinedCount,
        upcomingNext7Days,
        totalRevenue,
        avgBookingValue,
      };
    },
    enabled: !!user && canAccess,
    staleTime: 30000, // 30 seconds
    retry: 2,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    canAccess,
    canViewFinancials,
  };
}
