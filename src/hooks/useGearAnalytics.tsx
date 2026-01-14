import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export interface GearUsageStats {
  gear_id: string;
  gear_name: string;
  is_bundle: boolean;
  usage_count: number;
  last_used_date: string | null;
  approved_usage: number;
  pending_usage: number;
  needs_date_usage: number;
  declined_usage: number;
}

interface UseGearAnalyticsOptions {
  dateRange?: { start: Date; end: Date };
}

export function useGearAnalytics(options?: UseGearAnalyticsOptions) {
  const { user, role } = useAuth();
  const canAccess = role === 'admin' || role === 'account_manager';

  return useQuery({
    queryKey: ['gear-analytics', options?.dateRange?.start?.toISOString(), options?.dateRange?.end?.toISOString(), role],
    queryFn: async (): Promise<GearUsageStats[]> => {
      if (!canAccess) {
        throw new Error('Access denied');
      }

      console.log('[useGearAnalytics] Fetching gear usage analytics...');

      // Query booking_items with gear info and booking details
      let bookingsQuery = supabase
        .from('bookings')
        .select('id, status, shoot_date, created_at');

      // Apply date filter
      if (options?.dateRange?.start) {
        bookingsQuery = bookingsQuery.gte('created_at', options.dateRange.start.toISOString());
      }
      if (options?.dateRange?.end) {
        bookingsQuery = bookingsQuery.lte('created_at', options.dateRange.end.toISOString());
      }

      const { data: bookings, error: bookingsError } = await bookingsQuery;

      if (bookingsError) {
        console.error('[useGearAnalytics] Error fetching bookings:', bookingsError);
        throw bookingsError;
      }

      const bookingIds = bookings?.map(b => b.id) || [];
      const bookingMap = new Map(bookings?.map(b => [b.id, b]) || []);

      if (bookingIds.length === 0) {
        return [];
      }

      // Fetch booking items for these bookings
      const { data: bookingItems, error: itemsError } = await supabase
        .from('booking_items')
        .select('gear_id, booking_id')
        .in('booking_id', bookingIds);

      if (itemsError) {
        console.error('[useGearAnalytics] Error fetching booking items:', itemsError);
        throw itemsError;
      }

      // Fetch gear info
      const gearIds = [...new Set(bookingItems?.map(bi => bi.gear_id) || [])];
      
      if (gearIds.length === 0) {
        return [];
      }

      const { data: gearList, error: gearError } = await supabase
        .from('gear')
        .select('id, name, is_bundle')
        .in('id', gearIds);

      if (gearError) {
        console.error('[useGearAnalytics] Error fetching gear:', gearError);
        throw gearError;
      }

      const gearMap = new Map(gearList?.map(g => [g.id, g]) || []);

      // Aggregate stats
      const statsMap = new Map<string, GearUsageStats>();

      bookingItems?.forEach(bi => {
        const gear = gearMap.get(bi.gear_id);
        const booking = bookingMap.get(bi.booking_id);
        
        if (!gear || !booking) return;

        const existing = statsMap.get(bi.gear_id) || {
          gear_id: bi.gear_id,
          gear_name: gear.name,
          is_bundle: gear.is_bundle,
          usage_count: 0,
          last_used_date: null,
          approved_usage: 0,
          pending_usage: 0,
          needs_date_usage: 0,
          declined_usage: 0,
        };

        existing.usage_count++;

        // Update last used date
        if (booking.shoot_date) {
          if (!existing.last_used_date || booking.shoot_date > existing.last_used_date) {
            existing.last_used_date = booking.shoot_date;
          }
        }

        // Status breakdown
        if (['approved', 'confirmed', 'completed'].includes(booking.status)) {
          existing.approved_usage++;
        } else if (booking.status === 'pending_approval') {
          existing.pending_usage++;
        } else if (booking.status === 'needs_confirmation') {
          existing.needs_date_usage++;
        } else if (booking.status === 'declined') {
          existing.declined_usage++;
        }

        statsMap.set(bi.gear_id, existing);
      });

      const result = Array.from(statsMap.values())
        .sort((a, b) => b.usage_count - a.usage_count);

      console.log('[useGearAnalytics] Fetched usage for', result.length, 'gear items');

      return result;
    },
    enabled: !!user && canAccess,
    staleTime: 30000,
  });
}

export function useGearSearch(searchTerm: string) {
  const { user, role } = useAuth();
  const canAccess = role === 'admin' || role === 'account_manager';

  return useQuery({
    queryKey: ['gear-search', searchTerm, role],
    queryFn: async () => {
      if (!searchTerm || searchTerm.length < 2) {
        return [];
      }

      const { data, error } = await supabase
        .from('gear')
        .select('id, name, is_bundle')
        .ilike('name', `%${searchTerm}%`)
        .eq('is_active', true)
        .limit(10);

      if (error) {
        console.error('[useGearSearch] Error:', error);
        throw error;
      }

      return data || [];
    },
    enabled: !!user && canAccess && searchTerm.length >= 2,
    staleTime: 10000,
  });
}
