import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Booking, BookingItem, GearSelection, VAT_RATE, BookingStatus } from '@/types/database';
import { useAuth } from './useAuth';

interface CreateBookingData {
  account_manager_id: string | null;
  client: string;
  shoot_name: string;
  track_number: string;
  shoot_date?: string;
  shoot_duration: 'half_day' | 'full_day';
  gear_selections: GearSelection[];
}

export function useBookings(status?: BookingStatus | BookingStatus[]) {
  const { user, role } = useAuth();

  return useQuery({
    queryKey: ['bookings', status, user?.id, role],
    queryFn: async () => {
      if (!user) return [];

      let query = supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false });

      if (status) {
        if (Array.isArray(status)) {
          query = query.in('status', status);
        } else {
          query = query.eq('status', status);
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Booking[];
    },
    enabled: !!user,
  });
}

export function useBookingWithDetails(bookingId: string) {
  return useQuery({
    queryKey: ['booking', bookingId],
    queryFn: async () => {
      const { data: booking, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', bookingId)
        .single();

      if (error) throw error;

      // Fetch items
      const { data: items } = await supabase
        .from('booking_items')
        .select('*, gear:gear_id(*)')
        .eq('booking_id', bookingId);

      return { ...booking, items } as Booking & { items: (BookingItem & { gear: any })[] };
    },
    enabled: !!bookingId,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (data: CreateBookingData) => {
      if (!user) throw new Error('Not authenticated');

      // Calculate total (prices are VAT-inclusive)
      let totalIncVat = 0;
      data.gear_selections.forEach(selection => {
        const price = selection.duration === 'full_day' 
          ? selection.gear.full_day_price 
          : selection.gear.half_day_price;
        totalIncVat += price;
      });

      const totalExVat = totalIncVat / (1 + VAT_RATE);
      const vatAmount = totalIncVat - totalExVat;

      // In test mode without account manager, auto-approve to needs_confirmation
      const isTestMode = !data.account_manager_id;
      const initialStatus = isTestMode ? 'needs_confirmation' : 'pending_approval';

      // Create booking
      const { data: booking, error } = await supabase
        .from('bookings')
        .insert({
          creator_id: user.id,
          account_manager_id: data.account_manager_id || user.id, // Use self as fallback in test mode
          client: data.client,
          shoot_name: data.shoot_name,
          track_number: data.track_number,
          shoot_date: data.shoot_date || null,
          shoot_duration: data.shoot_duration,
          total_ex_vat: totalExVat,
          vat_amount: vatAmount,
          total_inc_vat: totalIncVat,
          status: initialStatus,
        })
        .select()
        .single();

      if (error) throw error;

      // Create booking items
      const items = data.gear_selections.map(selection => ({
        booking_id: booking.id,
        gear_id: selection.gear.id,
        duration: selection.duration,
        price: selection.duration === 'full_day' 
          ? selection.gear.full_day_price 
          : selection.gear.half_day_price,
      }));

      const { error: itemsError } = await supabase
        .from('booking_items')
        .insert(items);

      if (itemsError) throw itemsError;

      return booking;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useApproveBooking() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (bookingId: string) => {
      if (!user) throw new Error('Not authenticated');

      const { data: booking } = await supabase
        .from('bookings')
        .select('shoot_date')
        .eq('id', bookingId)
        .single();

      const newStatus = booking?.shoot_date ? 'confirmed' : 'needs_confirmation';

      const { error } = await supabase
        .from('bookings')
        .update({
          status: newStatus,
          approved_at: new Date().toISOString(),
          approved_by: user.id,
        })
        .eq('id', bookingId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useDeclineBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, reason }: { bookingId: string; reason: 'no_budget' | 'out_of_budget' | 'cancelled' }) => {
      const newStatus = reason === 'out_of_budget' ? 'needs_confirmation' : 'declined';

      const { error } = await supabase
        .from('bookings')
        .update({
          status: newStatus,
          decline_reason: reason,
        })
        .eq('id', bookingId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useConfirmDate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, date }: { bookingId: string; date: string }) => {
      const { error } = await supabase
        .from('bookings')
        .update({
          shoot_date: date,
          status: 'confirmed',
        })
        .eq('id', bookingId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useAccountManagers() {
  return useQuery({
    queryKey: ['account-managers'],
    queryFn: async () => {
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'account_manager');

      if (roleError) throw roleError;
      if (!roleData?.length) return [];

      const userIds = roleData.map(r => r.user_id);
      
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .in('user_id', userIds);

      if (profileError) throw profileError;
      return profiles || [];
    },
  });
}
