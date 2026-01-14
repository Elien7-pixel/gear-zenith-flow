import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

export interface BookingForInvoice {
  id: string;
  client: string;
  shoot_name: string;
  track_number: string;
  shoot_date: string | null;
  shoot_duration: string;
  account_manager_id: string;
  creator_id: string;
  total_ex_vat: number | null;
  vat_amount: number | null;
  total_inc_vat: number | null;
  status: string;
  invoiced: boolean;
  invoiced_at: string | null;
  invoice_email_sent_at: string | null;
  invoice_email_error: string | null;
  created_at: string;
  account_manager_name?: string;
  creator_name?: string;
}

export function useNeedsInvoice() {
  const { user, role } = useAuth();
  const canAccess = role === 'admin';

  return useQuery({
    queryKey: ['needs-invoice', role],
    queryFn: async (): Promise<BookingForInvoice[]> => {
      if (!canAccess) {
        throw new Error('Access denied');
      }

      console.log('[useNeedsInvoice] Fetching bookings needing invoice...');

      // Get approved bookings that haven't been invoiced
      // Include 'needs_confirmation' as it's still an approved booking awaiting date
      const { data: bookings, error } = await supabase
        .from('bookings')
        .select('id, client, shoot_name, track_number, shoot_date, shoot_duration, account_manager_id, creator_id, total_ex_vat, vat_amount, total_inc_vat, status, invoiced, invoiced_at, invoice_email_sent_at, invoice_email_error, created_at')
        .in('status', ['approved', 'confirmed', 'completed', 'needs_confirmation'])
        .eq('invoiced', false)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[useNeedsInvoice] Error:', error);
        throw error;
      }

      // Get profile names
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

      const result: BookingForInvoice[] = (bookings || []).map(b => ({
        ...b,
        account_manager_name: profileMap.get(b.account_manager_id)?.first_name || 
                              profileMap.get(b.account_manager_id)?.full_name || 
                              'Unknown',
        creator_name: profileMap.get(b.creator_id)?.first_name || 
                      profileMap.get(b.creator_id)?.full_name || 
                      'Unknown',
      }));

      console.log('[useNeedsInvoice] Fetched', result.length, 'bookings needing invoice');

      return result;
    },
    enabled: !!user && canAccess,
    staleTime: 10000,
  });
}

export function useMarkInvoiced() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (bookingId: string) => {
      if (!user) throw new Error('Not authenticated');

      console.log('[useMarkInvoiced] Marking booking as invoiced:', bookingId);

      const { error } = await supabase
        .from('bookings')
        .update({
          invoiced: true,
          invoiced_at: new Date().toISOString(),
          invoiced_by: user.id,
        })
        .eq('id', bookingId);

      if (error) {
        console.error('[useMarkInvoiced] Error:', error);
        throw error;
      }

      return bookingId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['needs-invoice'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      toast.success('Booking marked as invoiced');
    },
    onError: (error) => {
      console.error('[useMarkInvoiced] Mutation error:', error);
      toast.error('Failed to mark as invoiced');
    },
  });
}
