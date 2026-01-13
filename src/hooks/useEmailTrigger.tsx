import { supabase } from "@/integrations/supabase/client";

type EmailEventType = 
  | "booking_submitted_am_approval"
  | "booking_approved_cc_notify"
  | "booking_declined_cc_notify"
  | "booking_needs_confirmation_cc_notify"
  | "booking_updated_reapproval_am"
  | "xero_draft_created_admin_notify";

interface TriggerEmailParams {
  event_type: EmailEventType;
  booking_id: string;
  additional_data?: Record<string, any>;
}

export async function triggerBookingEmail({ event_type, booking_id, additional_data }: TriggerEmailParams): Promise<void> {
  try {
    console.log(`Triggering email: ${event_type} for booking: ${booking_id}`);
    
    const { data, error } = await supabase.functions.invoke("send-booking-email", {
      body: { event_type, booking_id, additional_data },
    });

    if (error) {
      console.error("Error triggering email:", error);
      // Don't throw - email failures shouldn't block the main operation
    } else {
      console.log("Email triggered successfully:", data);
    }
  } catch (err) {
    console.error("Failed to invoke email function:", err);
    // Don't throw - email failures shouldn't block the main operation
  }
}

// Convenience functions for specific events
export const emailTriggers = {
  bookingSubmitted: (bookingId: string) => 
    triggerBookingEmail({ event_type: "booking_submitted_am_approval", booking_id: bookingId }),
  
  bookingApproved: (bookingId: string) => 
    triggerBookingEmail({ event_type: "booking_approved_cc_notify", booking_id: bookingId }),
  
  bookingDeclined: (bookingId: string) => 
    triggerBookingEmail({ event_type: "booking_declined_cc_notify", booking_id: bookingId }),
  
  bookingNeedsConfirmation: (bookingId: string) => 
    triggerBookingEmail({ event_type: "booking_needs_confirmation_cc_notify", booking_id: bookingId }),
  
  bookingUpdatedReapproval: (bookingId: string) => 
    triggerBookingEmail({ event_type: "booking_updated_reapproval_am", booking_id: bookingId }),
  
  xeroDraftCreated: (bookingId: string) => 
    triggerBookingEmail({ event_type: "xero_draft_created_admin_notify", booking_id: bookingId }),
};
