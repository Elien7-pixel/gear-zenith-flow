import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

// In-memory cache for blocked gear by date
const blockedGearCache = new Map<string, Set<string>>();

export function useBlockedGear(shootDate: Date | null | undefined) {
  const dateKey = shootDate ? format(shootDate, 'yyyy-MM-dd') : null;

  return useQuery({
    queryKey: ['blocked-gear', dateKey],
    queryFn: async () => {
      if (!dateKey || !shootDate) {
        return new Set<string>();
      }

      // Check cache first
      if (blockedGearCache.has(dateKey)) {
        console.log('[BLOCKED_GEAR] Cache hit for', dateKey);
        return blockedGearCache.get(dateKey)!;
      }

      console.log('[BLOCKED_GEAR] Fetching for date:', dateKey);

      // Query booking_items joined with bookings where shoot_date matches and status is approved/confirmed
      const startOfDay = new Date(shootDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(shootDate);
      endOfDay.setHours(23, 59, 59, 999);

      const { data, error } = await supabase
        .from('booking_items')
        .select(`
          gear_id,
          bookings!inner (
            shoot_date,
            status
          )
        `)
        .gte('bookings.shoot_date', startOfDay.toISOString())
        .lte('bookings.shoot_date', endOfDay.toISOString())
        .in('bookings.status', ['approved', 'confirmed']);

      if (error) {
        console.error('[BLOCKED_GEAR_ERROR]', error);
        throw error;
      }

      const blockedIds = new Set<string>(data?.map(item => item.gear_id) || []);
      
      // Cache the result
      blockedGearCache.set(dateKey, blockedIds);
      console.log('[BLOCKED_GEAR] Found', blockedIds.size, 'blocked items for', dateKey);

      return blockedIds;
    },
    enabled: !!dateKey,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Helper to clear cache when needed (e.g., after creating a booking)
export function clearBlockedGearCache() {
  blockedGearCache.clear();
}
