import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Booking, BookingItem, GearSelection, VAT_RATE, BookingStatus } from '@/types/database';
import { useAuth } from './useAuth';
import { notificationTriggers } from './useNotifications';

// Helper to get user's display name - NO EMAIL EXPOSURE
async function getUserDisplayName(userId: string): Promise<string> {
  const { data } = await supabase
    .from('profiles')
    .select('full_name, first_name')
    .eq('user_id', userId)
    .single();
  
  return data?.first_name || data?.full_name?.split(' ')[0] || 'User';
}

interface CreateBookingData {
  account_manager_id: string | null;
  client: string;
  shoot_name: string;
  track_number: string;
  shoot_date?: string;
  shoot_duration: 'half_day' | 'full_day';
  gear_selections: GearSelection[];
}

interface UpdateBookingData {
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

      // Explicit field selection - no sensitive data exposure
      let query = supabase
        .from('bookings')
        .select('id, creator_id, account_manager_id, client, shoot_name, track_number, shoot_date, shoot_duration, status, decline_reason, total_ex_vat, vat_amount, total_inc_vat, approved_at, approved_by, xero_invoice_id, created_at, updated_at')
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
      console.log('[FETCH_BOOKING_START]', bookingId);

      try {
        // Explicit field selection - no sensitive data exposure
        const { data: booking, error } = await supabase
          .from('bookings')
          .select('id, creator_id, account_manager_id, client, shoot_name, track_number, shoot_date, shoot_duration, status, decline_reason, total_ex_vat, vat_amount, total_inc_vat, approved_at, approved_by, xero_invoice_id, created_at, updated_at')
          .eq('id', bookingId)
          .single();

        if (error) throw error;

        // Fetch items
        const { data: items, error: itemsError } = await supabase
          .from('booking_items')
          .select('*, gear:gear_id(*)')
          .eq('booking_id', bookingId);

        if (itemsError) throw itemsError;

        const result = { ...booking, items } as Booking & { items: (BookingItem & { gear: any })[] };
        console.log('[FETCH_BOOKING_SUCCESS]', result);
        return result;
      } catch (err) {
        console.error('[FETCH_BOOKING_ERROR]', err);
        throw err;
      }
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

      // Trigger in-app notification
      if (!isTestMode && data.account_manager_id) {
        const creatorName = await getUserDisplayName(user.id);
        notificationTriggers.bookingSubmitted(
          booking.id, 
          data.account_manager_id, 
          creatorName, 
          data.shoot_name
        );
      }

      return booking;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useUpdateBooking() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({ 
      bookingId, 
      data, 
      isResubmit = false 
    }: { 
      bookingId: string; 
      data: UpdateBookingData; 
      isResubmit?: boolean;
    }) => {
      if (!user) throw new Error('Not authenticated');

      // Calculate new totals
      let totalIncVat = 0;
      data.gear_selections.forEach(selection => {
        const price = selection.duration === 'full_day' 
          ? selection.gear.full_day_price 
          : selection.gear.half_day_price;
        totalIncVat += price;
      });

      const totalExVat = totalIncVat / (1 + VAT_RATE);
      const vatAmount = totalIncVat - totalExVat;

      // Determine new status
      const isTestMode = !data.account_manager_id;
      let newStatus: BookingStatus | undefined;
      
      if (isResubmit) {
        // Resubmitting a declined/cancelled booking
        newStatus = isTestMode ? 'needs_confirmation' : 'pending_approval';
      }

      // Update booking
      const updateData: any = {
        account_manager_id: data.account_manager_id || user.id,
        client: data.client,
        shoot_name: data.shoot_name,
        track_number: data.track_number,
        shoot_date: data.shoot_date || null,
        shoot_duration: data.shoot_duration,
        total_ex_vat: totalExVat,
        vat_amount: vatAmount,
        total_inc_vat: totalIncVat,
      };

      if (newStatus) {
        updateData.status = newStatus;
        updateData.decline_reason = null;
      }

      const { error } = await supabase
        .from('bookings')
        .update(updateData)
        .eq('id', bookingId);

      if (error) throw error;

      // Delete old items
      const { error: deleteError } = await supabase
        .from('booking_items')
        .delete()
        .eq('booking_id', bookingId);

      if (deleteError) throw deleteError;

      // Create new items
      const items = data.gear_selections.map(selection => ({
        booking_id: bookingId,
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

      // Trigger in-app notifications
      if (!isTestMode && data.account_manager_id) {
        const creatorName = await getUserDisplayName(user.id);
        if (isResubmit) {
          // Resubmitting sends a new approval request
          notificationTriggers.bookingSubmitted(
            bookingId,
            data.account_manager_id,
            creatorName,
            data.shoot_name
          );
        } else {
          // Regular edit of pending booking - send re-approval request
          notificationTriggers.bookingUpdatedReapproval(
            bookingId,
            data.account_manager_id,
            data.shoot_name
          );
        }
      }

      return { bookingId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['booking'] });
    },
  });
}

export function useDeleteBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (bookingId: string) => {
      // Delete booking items first (cascade should handle this, but being explicit)
      const { error: itemsError } = await supabase
        .from('booking_items')
        .delete()
        .eq('booking_id', bookingId);

      if (itemsError) throw itemsError;

      // Delete booking
      const { error } = await supabase
        .from('bookings')
        .delete()
        .eq('id', bookingId);

      if (error) throw error;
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
        .select('shoot_date, shoot_name, creator_id, invoice_email_sent_at')
        .eq('id', bookingId)
        .single();

      if (!booking) throw new Error('Booking not found');

      const newStatus = booking.shoot_date ? 'confirmed' : 'needs_confirmation';

      // Update booking: set status, mark as needs invoice (invoiced = false)
      const { error } = await supabase
        .from('bookings')
        .update({
          status: newStatus,
          approved_at: new Date().toISOString(),
          approved_by: user.id,
          invoiced: false, // Mark as needs invoice
        })
        .eq('id', bookingId);

      if (error) throw error;

      // Trigger in-app notifications
      if (newStatus === 'confirmed') {
        notificationTriggers.bookingApproved(
          bookingId,
          booking.creator_id,
          booking.shoot_name,
          true
        );
      } else {
        // Needs confirmation - no date yet
        notificationTriggers.bookingNeedsConfirmation(
          bookingId,
          booking.creator_id,
          booking.shoot_name
        );
      }

      // Send invoice email to Nalize (only if not already sent - edge function handles idempotency)
      if (!booking.invoice_email_sent_at) {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData?.session?.access_token;

          if (accessToken) {
            console.log('[useApproveBooking] Triggering invoice email for booking:', bookingId);
            
            // Fire and forget - don't block approval on email
            supabase.functions.invoke('send-invoice-email', {
              body: { bookingId },
              headers: { Authorization: `Bearer ${accessToken}` },
            }).then(({ error: emailError }) => {
              if (emailError) {
                console.error('[useApproveBooking] Invoice email error:', emailError);
              } else {
                console.log('[useApproveBooking] Invoice email sent successfully');
              }
            });
          }
        } catch (emailErr) {
          // Don't fail approval if email fails
          console.error('[useApproveBooking] Error triggering invoice email:', emailErr);
        }
      }

      return { bookingId, newStatus };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['needs-invoice'] });
    },
  });
}

export function useDeclineBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ bookingId, reason }: { bookingId: string; reason: 'no_budget' | 'out_of_budget' | 'cancelled' }) => {
      // Fetch booking details first
      const { data: booking } = await supabase
        .from('bookings')
        .select('shoot_name, creator_id')
        .eq('id', bookingId)
        .single();

      if (!booking) throw new Error('Booking not found');

      const newStatus = reason === 'out_of_budget' ? 'needs_confirmation' : 'declined';

      const { error } = await supabase
        .from('bookings')
        .update({
          status: newStatus,
          decline_reason: reason,
        })
        .eq('id', bookingId);

      if (error) throw error;

      // Trigger decline notification
      notificationTriggers.bookingDeclined(
        bookingId,
        booking.creator_id,
        booking.shoot_name,
        reason
      );

      return { bookingId };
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
      // Fetch booking details first
      const { data: booking } = await supabase
        .from('bookings')
        .select('shoot_name, creator_id')
        .eq('id', bookingId)
        .single();

      if (!booking) throw new Error('Booking not found');

      const { error } = await supabase
        .from('bookings')
        .update({
          shoot_date: date,
          status: 'confirmed',
        })
        .eq('id', bookingId);

      if (error) throw error;

      // Send confirmation notification to content creator
      notificationTriggers.bookingApproved(
        bookingId,
        booking.creator_id,
        booking.shoot_name,
        true
      );

      return { bookingId };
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
      // Minimal, non-PII directory (no email)
      const { data, error } = await supabase
        .from('account_managers_public')
        .select('user_id, first_name, full_name');

      if (error) throw error;
      return data || [];
    },
    // Deterministic freshness for the booking dialog
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}
