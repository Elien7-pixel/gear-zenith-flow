import { useAuth } from '@/hooks/useAuth';
import { AppRole } from '@/types/database';

/**
 * Hook to determine pricing visibility based on user role.
 * 
 * Rules:
 * - Content Creator: NEVER sees pricing
 * - Account Manager: Sees pricing EXCEPT in calendar event details
 * - Admin: Sees pricing EVERYWHERE including calendar
 */
export function usePriceVisibility(context: 'default' | 'calendar' = 'default') {
  const { role } = useAuth();

  // Content Creator never sees prices
  if (role === 'content_creator' || !role) {
    return { showPrice: false };
  }

  // Admin always sees prices
  if (role === 'admin') {
    return { showPrice: true };
  }

  // Account Manager sees prices except in calendar
  if (role === 'account_manager') {
    return { showPrice: context !== 'calendar' };
  }

  return { showPrice: false };
}
