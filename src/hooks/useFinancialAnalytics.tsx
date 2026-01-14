import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { format, startOfMonth, subMonths } from 'date-fns';

export interface MonthlyFinancials {
  month: string;
  monthLabel: string;
  booking_count: number;
  revenue_ex_vat: number | null;
  revenue_inc_vat: number | null;
  avg_booking_value: number | null;
}

export interface OverallFinancials {
  totalBookings: number;
  totalRevenueExVat: number | null;
  totalRevenueIncVat: number | null;
  avgBookingValue: number | null;
}

export function useFinancialAnalytics() {
  const { user, role } = useAuth();
  const canAccess = role === 'admin';

  const monthlyQuery = useQuery({
    queryKey: ['financial-analytics-monthly', role],
    queryFn: async (): Promise<MonthlyFinancials[]> => {
      if (!canAccess) {
        throw new Error('Access denied');
      }

      console.log('[useFinancialAnalytics] Fetching monthly financials...');

      // Get approved bookings with financial data
      const { data: bookings, error } = await supabase
        .from('bookings')
        .select('id, total_ex_vat, total_inc_vat, shoot_date, approved_at, created_at, status')
        .in('status', ['approved', 'confirmed', 'completed']);

      if (error) {
        console.error('[useFinancialAnalytics] Error:', error);
        throw error;
      }

      // Group by month
      const monthlyMap = new Map<string, MonthlyFinancials>();

      // Pre-populate last 12 months
      for (let i = 0; i < 12; i++) {
        const date = startOfMonth(subMonths(new Date(), i));
        const monthKey = format(date, 'yyyy-MM');
        const monthLabel = format(date, 'MMM yyyy');
        monthlyMap.set(monthKey, {
          month: monthKey,
          monthLabel,
          booking_count: 0,
          revenue_ex_vat: 0,
          revenue_inc_vat: 0,
          avg_booking_value: null,
        });
      }

      bookings?.forEach(b => {
        const dateStr = b.shoot_date || b.approved_at || b.created_at;
        const date = new Date(dateStr);
        const monthKey = format(date, 'yyyy-MM');
        
        const existing = monthlyMap.get(monthKey);
        if (existing) {
          existing.booking_count++;
          existing.revenue_ex_vat = (existing.revenue_ex_vat || 0) + (b.total_ex_vat || 0);
          existing.revenue_inc_vat = (existing.revenue_inc_vat || 0) + (b.total_inc_vat || 0);
        }
      });

      // Calculate averages
      monthlyMap.forEach(m => {
        if (m.booking_count > 0 && m.revenue_ex_vat) {
          m.avg_booking_value = m.revenue_ex_vat / m.booking_count;
        }
      });

      const result = Array.from(monthlyMap.values())
        .sort((a, b) => b.month.localeCompare(a.month));

      console.log('[useFinancialAnalytics] Fetched', result.length, 'months of data');

      return result;
    },
    enabled: !!user && canAccess,
    staleTime: 30000,
  });

  const overallQuery = useQuery({
    queryKey: ['financial-analytics-overall', role],
    queryFn: async (): Promise<OverallFinancials> => {
      if (!canAccess) {
        throw new Error('Access denied');
      }

      console.log('[useFinancialAnalytics] Fetching overall financials...');

      const { data: bookings, error } = await supabase
        .from('bookings')
        .select('id, total_ex_vat, total_inc_vat, status')
        .in('status', ['approved', 'confirmed', 'completed']);

      if (error) {
        console.error('[useFinancialAnalytics] Error:', error);
        throw error;
      }

      const totalBookings = bookings?.length || 0;
      let totalRevenueExVat = 0;
      let totalRevenueIncVat = 0;

      bookings?.forEach(b => {
        totalRevenueExVat += b.total_ex_vat || 0;
        totalRevenueIncVat += b.total_inc_vat || 0;
      });

      return {
        totalBookings,
        totalRevenueExVat: totalBookings > 0 ? totalRevenueExVat : null,
        totalRevenueIncVat: totalBookings > 0 ? totalRevenueIncVat : null,
        avgBookingValue: totalBookings > 0 ? totalRevenueExVat / totalBookings : null,
      };
    },
    enabled: !!user && canAccess,
    staleTime: 30000,
  });

  return {
    monthly: monthlyQuery.data,
    overall: overallQuery.data,
    isLoading: monthlyQuery.isLoading || overallQuery.isLoading,
    isError: monthlyQuery.isError || overallQuery.isError,
    error: monthlyQuery.error || overallQuery.error,
    refetch: () => {
      monthlyQuery.refetch();
      overallQuery.refetch();
    },
    canAccess,
  };
}
