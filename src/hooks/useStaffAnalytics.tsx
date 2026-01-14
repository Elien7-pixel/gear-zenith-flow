import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export interface StaffStats {
  user_id: string;
  role_type: 'account_manager' | 'content_creator';
  display_name: string;
  total_bookings: number;
  approved_count: number;
  pending_count: number;
  needs_date_count: number;
  declined_count: number;
}

interface UseStaffAnalyticsOptions {
  dateRange?: { start: Date; end: Date };
  statusFilter?: string;
}

export function useStaffAnalytics(options?: UseStaffAnalyticsOptions) {
  const { user, role } = useAuth();
  const canAccess = role === 'admin' || role === 'account_manager';

  return useQuery({
    queryKey: ['staff-analytics', options?.dateRange?.start?.toISOString(), options?.dateRange?.end?.toISOString(), options?.statusFilter, role],
    queryFn: async (): Promise<{ accountManagers: StaffStats[]; contentCreators: StaffStats[] }> => {
      if (!canAccess) {
        throw new Error('Access denied');
      }

      console.log('[useStaffAnalytics] Fetching staff analytics...');

      // For proper filtering, we need to query bookings directly with date filters
      let query = supabase
        .from('bookings')
        .select('id, account_manager_id, creator_id, status, created_at');

      // Apply date filter if provided
      if (options?.dateRange?.start) {
        query = query.gte('created_at', options.dateRange.start.toISOString());
      }
      if (options?.dateRange?.end) {
        query = query.lte('created_at', options.dateRange.end.toISOString());
      }

      // Apply status filter if provided
      if (options?.statusFilter && options.statusFilter !== 'all') {
        query = query.eq('status', options.statusFilter as 'pending_approval' | 'approved' | 'declined' | 'needs_confirmation' | 'confirmed' | 'completed' | 'cancelled');
      }

      const { data: bookings, error: bookingsError } = await query;

      if (bookingsError) {
        console.error('[useStaffAnalytics] Error fetching bookings:', bookingsError);
        throw bookingsError;
      }

      // Get all relevant profiles
      const userIds = new Set<string>();
      bookings?.forEach(b => {
        if (b.account_manager_id) userIds.add(b.account_manager_id);
        if (b.creator_id) userIds.add(b.creator_id);
      });

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, first_name, full_name')
        .in('user_id', Array.from(userIds));

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      // Aggregate AM stats
      const amStatsMap = new Map<string, StaffStats>();
      const ccStatsMap = new Map<string, StaffStats>();

      bookings?.forEach(b => {
        // Account Manager stats
        if (b.account_manager_id) {
          const existing = amStatsMap.get(b.account_manager_id) || {
            user_id: b.account_manager_id,
            role_type: 'account_manager' as const,
            display_name: profileMap.get(b.account_manager_id)?.first_name || 
                          profileMap.get(b.account_manager_id)?.full_name || 
                          'Unknown',
            total_bookings: 0,
            approved_count: 0,
            pending_count: 0,
            needs_date_count: 0,
            declined_count: 0,
          };

          existing.total_bookings++;
          if (['approved', 'confirmed', 'completed'].includes(b.status)) {
            existing.approved_count++;
          } else if (b.status === 'pending_approval') {
            existing.pending_count++;
          } else if (b.status === 'needs_confirmation') {
            existing.needs_date_count++;
          } else if (b.status === 'declined') {
            existing.declined_count++;
          }

          amStatsMap.set(b.account_manager_id, existing);
        }

        // Content Creator stats
        if (b.creator_id) {
          const existing = ccStatsMap.get(b.creator_id) || {
            user_id: b.creator_id,
            role_type: 'content_creator' as const,
            display_name: profileMap.get(b.creator_id)?.first_name || 
                          profileMap.get(b.creator_id)?.full_name || 
                          'Unknown',
            total_bookings: 0,
            approved_count: 0,
            pending_count: 0,
            needs_date_count: 0,
            declined_count: 0,
          };

          existing.total_bookings++;
          if (['approved', 'confirmed', 'completed'].includes(b.status)) {
            existing.approved_count++;
          } else if (b.status === 'pending_approval') {
            existing.pending_count++;
          } else if (b.status === 'needs_confirmation') {
            existing.needs_date_count++;
          } else if (b.status === 'declined') {
            existing.declined_count++;
          }

          ccStatsMap.set(b.creator_id, existing);
        }
      });

      // Sort by total bookings desc
      const accountManagers = Array.from(amStatsMap.values())
        .sort((a, b) => b.total_bookings - a.total_bookings);
      const contentCreators = Array.from(ccStatsMap.values())
        .sort((a, b) => b.total_bookings - a.total_bookings);

      console.log('[useStaffAnalytics] Fetched', accountManagers.length, 'AMs and', contentCreators.length, 'CCs');

      return { accountManagers, contentCreators };
    },
    enabled: !!user && canAccess,
    staleTime: 30000,
  });
}
