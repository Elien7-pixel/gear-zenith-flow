import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export type NotificationType = 
  | 'booking_submitted_approval'
  | 'booking_approved'
  | 'booking_declined'
  | 'booking_needs_confirmation'
  | 'booking_updated_reapproval'
  | 'xero_draft_created';

export interface Notification {
  id: string;
  user_id: string;
  booking_id: string | null;
  type: NotificationType;
  title: string;
  message: string;
  action_link: string | null;
  is_read: boolean;
  created_at: string;
}

// Email sending helper
interface EmailPayload {
  type: NotificationType;
  recipientEmail: string;
  recipientName: string;
  bookingData: {
    shootName: string;
    client: string;
    trackNumber: string;
    shootDate: string | null;
    duration: string;
    declineReason?: string;
    gearItems?: string[];
  };
  actionUrl: string;
}

async function sendEmailNotification(payload: EmailPayload): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('send-email-notification', {
      body: payload,
    });
    
    if (error) {
      console.error('Error sending email notification:', error);
    } else {
      console.log('Email notification sent:', payload.type);
    }
  } catch (err) {
    console.error('Failed to send email notification:', err);
  }
}

// Helper to get user email from profiles
async function getUserEmail(userId: string): Promise<{ email: string; name: string } | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('email, full_name, first_name')
    .eq('user_id', userId)
    .single();
  
  if (error || !data?.email) {
    console.error('Could not get user email:', error);
    return null;
  }
  
  return {
    email: data.email,
    name: data.first_name || data.full_name || 'there',
  };
}

// Helper to get booking details for email
async function getBookingDetails(bookingId: string): Promise<EmailPayload['bookingData'] | null> {
  const { data: booking, error } = await supabase
    .from('bookings')
    .select(`
      shoot_name,
      client,
      track_number,
      shoot_date,
      shoot_duration,
      decline_reason,
      booking_items(gear(name))
    `)
    .eq('id', bookingId)
    .single();
  
  if (error || !booking) {
    console.error('Could not get booking details:', error);
    return null;
  }
  
  const gearItems = (booking.booking_items as any[])?.map(item => item.gear?.name).filter(Boolean) || [];
  
  return {
    shootName: booking.shoot_name,
    client: booking.client,
    trackNumber: booking.track_number,
    shootDate: booking.shoot_date,
    duration: booking.shoot_duration,
    declineReason: booking.decline_reason || undefined,
    gearItems,
  };
}

export function useNotifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: async () => {
      if (!user) return [];

      // Explicit field selection - no sensitive data exposure
      const { data, error } = await supabase
        .from('notifications')
        .select('id, user_id, booking_id, type, title, message, action_link, is_read, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as Notification[];
    },
    enabled: !!user,
  });

  // Subscribe to realtime updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  return query;
}

export function useUnreadCount() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['notifications-unread-count', user?.id],
    queryFn: async () => {
      if (!user) return 0;

      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async () => {
      if (!user) return;

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });
}

// Helper function to create notifications
interface CreateNotificationParams {
  user_id: string;
  booking_id?: string;
  type: NotificationType;
  title: string;
  message: string;
  action_link?: string;
}

export async function createNotification(params: CreateNotificationParams): Promise<void> {
  try {
    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: params.user_id,
        booking_id: params.booking_id || null,
        type: params.type,
        title: params.title,
        message: params.message,
        action_link: params.action_link || null,
        is_read: false,
      });

    if (error) {
      // Check if it's a duplicate (unique constraint violation)
      if (error.code === '23505') {
        console.log('Notification already exists, skipping duplicate');
        return;
      }
      console.error('Error creating notification:', error);
    }
  } catch (err) {
    console.error('Failed to create notification:', err);
  }
}

// Get base URL for action links
function getBaseUrl(): string {
  return typeof window !== 'undefined' ? window.location.origin : 'https://valhalla.app';
}

// Notification trigger functions that also send emails
export const notificationTriggers = {
  async bookingSubmitted(bookingId: string, accountManagerId: string, creatorName: string, shootName: string) {
    // Create in-app notification
    await createNotification({
      user_id: accountManagerId,
      booking_id: bookingId,
      type: 'booking_submitted_approval',
      title: 'Approval Needed',
      message: `${creatorName} submitted a booking for ${shootName}`,
      action_link: `/approvals?booking=${bookingId}`,
    });

    // Send email notification
    const userInfo = await getUserEmail(accountManagerId);
    const bookingData = await getBookingDetails(bookingId);
    
    if (userInfo && bookingData) {
      await sendEmailNotification({
        type: 'booking_submitted_approval',
        recipientEmail: userInfo.email,
        recipientName: userInfo.name,
        bookingData,
        actionUrl: `${getBaseUrl()}/approvals?booking=${bookingId}`,
      });
    }
  },

  async bookingApproved(bookingId: string, creatorId: string, shootName: string, hasDate: boolean) {
    const actionLink = hasDate ? '/calendar' : `/needs-confirmation?booking=${bookingId}`;
    
    // Create in-app notification
    await createNotification({
      user_id: creatorId,
      booking_id: bookingId,
      type: 'booking_approved',
      title: 'Booking Approved',
      message: `Your booking for ${shootName} has been approved`,
      action_link: actionLink,
    });

    // Send email notification
    const userInfo = await getUserEmail(creatorId);
    const bookingData = await getBookingDetails(bookingId);
    
    if (userInfo && bookingData) {
      await sendEmailNotification({
        type: 'booking_approved',
        recipientEmail: userInfo.email,
        recipientName: userInfo.name,
        bookingData,
        actionUrl: `${getBaseUrl()}${actionLink}`,
      });
    }
  },

  async bookingDeclined(bookingId: string, creatorId: string, shootName: string, declineReason: string) {
    const reasonText = declineReason === 'no_budget' ? 'No Budget' 
      : declineReason === 'out_of_budget' ? 'Out of Budget' 
      : 'Cancelled';
    
    // Create in-app notification
    await createNotification({
      user_id: creatorId,
      booking_id: bookingId,
      type: 'booking_declined',
      title: 'Booking Declined',
      message: `Booking declined — Reason: ${reasonText}`,
      action_link: `/dashboard?booking=${bookingId}`,
    });

    // Send email notification
    const userInfo = await getUserEmail(creatorId);
    const bookingData = await getBookingDetails(bookingId);
    
    if (userInfo && bookingData) {
      await sendEmailNotification({
        type: 'booking_declined',
        recipientEmail: userInfo.email,
        recipientName: userInfo.name,
        bookingData: { ...bookingData, declineReason },
        actionUrl: `${getBaseUrl()}/dashboard?booking=${bookingId}`,
      });
    }
  },

  async bookingNeedsConfirmation(bookingId: string, creatorId: string, shootName: string) {
    // Create in-app notification
    await createNotification({
      user_id: creatorId,
      booking_id: bookingId,
      type: 'booking_needs_confirmation',
      title: 'Date Required',
      message: `Your booking for ${shootName} is approved but needs a date`,
      action_link: `/needs-confirmation?booking=${bookingId}`,
    });

    // Send email notification
    const userInfo = await getUserEmail(creatorId);
    const bookingData = await getBookingDetails(bookingId);
    
    if (userInfo && bookingData) {
      await sendEmailNotification({
        type: 'booking_needs_confirmation',
        recipientEmail: userInfo.email,
        recipientName: userInfo.name,
        bookingData,
        actionUrl: `${getBaseUrl()}/needs-confirmation?booking=${bookingId}`,
      });
    }
  },

  async bookingUpdatedReapproval(bookingId: string, accountManagerId: string, shootName: string) {
    // Create in-app notification
    await createNotification({
      user_id: accountManagerId,
      booking_id: bookingId,
      type: 'booking_updated_reapproval',
      title: 'Re-Approval Required',
      message: `Booking updated for ${shootName} — please re-approve`,
      action_link: `/approvals?booking=${bookingId}`,
    });

    // Send email notification
    const userInfo = await getUserEmail(accountManagerId);
    const bookingData = await getBookingDetails(bookingId);
    
    if (userInfo && bookingData) {
      await sendEmailNotification({
        type: 'booking_updated_reapproval',
        recipientEmail: userInfo.email,
        recipientName: userInfo.name,
        bookingData,
        actionUrl: `${getBaseUrl()}/approvals?booking=${bookingId}`,
      });
    }
  },

  async xeroDraftCreated(bookingId: string, adminUserIds: string[], shootName: string) {
    const bookingData = await getBookingDetails(bookingId);
    
    // Create notification and send email for each admin
    for (const userId of adminUserIds) {
      await createNotification({
        user_id: userId,
        booking_id: bookingId,
        type: 'xero_draft_created',
        title: 'Draft Invoice Created',
        message: `Draft invoice created for ${shootName}`,
        action_link: `/dashboard?booking=${bookingId}`,
      });

      const userInfo = await getUserEmail(userId);
      
      if (userInfo && bookingData) {
        await sendEmailNotification({
          type: 'xero_draft_created',
          recipientEmail: userInfo.email,
          recipientName: userInfo.name,
          bookingData,
          actionUrl: `${getBaseUrl()}/dashboard?booking=${bookingId}`,
        });
      }
    }
  },
};
