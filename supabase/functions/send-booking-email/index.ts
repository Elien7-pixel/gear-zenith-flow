import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Fixed system constants
const FROM_EMAIL = "valhalla@cine-one.co.za";
const AUSTIN_EMAIL = "austin@cineone.co.za";

// Email event types
type EmailEventType = 
  | "booking_submitted_am_approval"
  | "booking_approved_cc_notify"
  | "booking_declined_cc_notify"
  | "booking_needs_confirmation_cc_notify"
  | "booking_updated_reapproval_am"
  | "xero_draft_created_admin_notify"
  | "email_send_failed_alert";

interface EmailRequest {
  event_type: EmailEventType;
  booking_id: string;
  additional_data?: Record<string, any>;
}

interface BookingWithDetails {
  id: string;
  creator_id: string;
  account_manager_id: string;
  client: string;
  shoot_name: string;
  track_number: string;
  shoot_date: string | null;
  shoot_duration: "half_day" | "full_day";
  status: string;
  decline_reason: string | null;
  total_ex_vat: number | null;
  total_inc_vat: number | null;
  vat_amount: number | null;
  updated_at: string;
  xero_invoice_id: string | null;
  booking_items: Array<{
    id: string;
    gear_id: string;
    duration: string;
    price: number;
    gear: {
      name: string;
      category: string;
    };
  }>;
}

interface Profile {
  user_id: string;
  email: string;
  full_name: string | null;
  first_name: string | null;
}

// Helper to get first name or email fallback
function getGreeting(profile: Profile | null, email?: string): string {
  if (profile?.first_name) return profile.first_name;
  if (profile?.full_name) {
    const firstName = profile.full_name.split(" ")[0];
    if (firstName) return firstName;
  }
  return email || profile?.email || "there";
}

// Format currency
function formatCurrency(amount: number | null): string {
  if (amount === null) return "R0.00";
  return `R${amount.toFixed(2)}`;
}

// Format shoot duration
function formatDuration(duration: string): string {
  return duration === "half_day" ? "Half Day (3 hours)" : "Full Day (4 hours)";
}

// Format decline reason
function formatDeclineReason(reason: string | null): string {
  switch (reason) {
    case "no_budget": return "No Budget";
    case "out_of_budget": return "Out of Budget";
    case "cancelled": return "Cancelled";
    default: return reason || "Not specified";
  }
}

// Generate gear summary text
function generateGearSummary(items: BookingWithDetails["booking_items"]): string {
  if (!items || items.length === 0) return "No gear selected";
  
  return items.map(item => {
    const duration = item.duration === "half_day" ? "Half Day" : "Full Day";
    return `• ${item.gear?.name || "Unknown"} (${duration})`;
  }).join("\n");
}

// Build base URL for links
function getBaseUrl(): string {
  // Use the Supabase URL to derive the app URL
  // In production, this would be configured
  return "https://fnkdlyhunxdhbaljemrn.lovableproject.com";
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const { event_type, booking_id, additional_data }: EmailRequest = await req.json();
    
    console.log(`Processing email event: ${event_type} for booking: ${booking_id}`);

    // Fetch booking with details
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        *,
        booking_items (
          id,
          gear_id,
          duration,
          price,
          gear (name, category)
        )
      `)
      .eq("id", booking_id)
      .single();

    if (bookingError || !booking) {
      console.error("Error fetching booking:", bookingError);
      throw new Error(`Booking not found: ${booking_id}`);
    }

    const typedBooking = booking as unknown as BookingWithDetails;
    const bookingVersion = new Date(typedBooking.updated_at);

    // Fetch creator profile
    const { data: creatorProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", typedBooking.creator_id)
      .single();

    // Fetch account manager profile
    const { data: amProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", typedBooking.account_manager_id)
      .single();

    // Determine recipient(s) and build email based on event type
    let recipients: string[] = [];
    let subject = "";
    let htmlBody = "";

    const baseUrl = getBaseUrl();
    const approvalLink = `${baseUrl}/approvals?booking=${typedBooking.id}`;
    const bookingLink = `${baseUrl}/dashboard?booking=${typedBooking.id}`;
    const needsConfirmationLink = `${baseUrl}/needs-confirmation?booking=${typedBooking.id}`;
    const calendarLink = `${baseUrl}/calendar`;

    switch (event_type) {
      case "booking_submitted_am_approval": {
        if (!amProfile) throw new Error("Account manager profile not found");
        recipients = [amProfile.email];
        subject = `Valhalla Approval Needed — ${typedBooking.shoot_name} (${typedBooking.track_number})`;
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Hi ${getGreeting(amProfile)},</h2>
            <p>A gear booking requires your approval.</p>
            
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Content Creator:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${getGreeting(creatorProfile)}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Client:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.client}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.shoot_name}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Track Number:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.track_number}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot Length:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${formatDuration(typedBooking.shoot_duration)}</td></tr>
            </table>
            
            <h3 style="color: #333; margin-top: 20px;">Gear Summary:</h3>
            <pre style="background: #f5f5f5; padding: 15px; border-radius: 5px; white-space: pre-wrap;">${generateGearSummary(typedBooking.booking_items)}</pre>
            
            <h3 style="color: #333; margin-top: 20px;">Quote Summary:</h3>
            <table style="width: 100%; border-collapse: collapse; margin: 10px 0;">
              <tr><td style="padding: 8px 0;"><strong>Subtotal (ex VAT):</strong></td><td style="padding: 8px 0;">${formatCurrency(typedBooking.total_ex_vat)}</td></tr>
              <tr><td style="padding: 8px 0;"><strong>VAT (15%):</strong></td><td style="padding: 8px 0;">${formatCurrency(typedBooking.vat_amount)}</td></tr>
              <tr><td style="padding: 8px 0; font-size: 18px;"><strong>Total (inc VAT):</strong></td><td style="padding: 8px 0; font-size: 18px;"><strong>${formatCurrency(typedBooking.total_inc_vat)}</strong></td></tr>
            </table>
            
            <div style="margin: 30px 0; text-align: center;">
              <a href="${approvalLink}" style="display: inline-block; background: #22c55e; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin-right: 10px;">Approve</a>
              <a href="${approvalLink}" style="display: inline-block; background: #ef4444; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">Decline</a>
            </div>
            
            <p style="color: #666; font-size: 12px; margin-top: 30px;">(No reply required. Please action via the link.)</p>
          </div>
        `;
        break;
      }

      case "booking_approved_cc_notify": {
        if (!creatorProfile) throw new Error("Creator profile not found");
        recipients = [creatorProfile.email];
        subject = `Booking Approved — ${typedBooking.shoot_name} (${typedBooking.track_number})`;
        
        const dateSection = typedBooking.shoot_date 
          ? `<p>View it in the calendar: <a href="${calendarLink}">Calendar</a></p>`
          : `<p>The date/time is still missing. Please add it here: <a href="${needsConfirmationLink}">Add Date</a></p>`;
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Hi ${getGreeting(creatorProfile)},</h2>
            <p>Your booking has been approved! 🎉</p>
            
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Client:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.client}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.shoot_name}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Track Number:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.track_number}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot Length:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${formatDuration(typedBooking.shoot_duration)}</td></tr>
            </table>
            
            ${dateSection}
          </div>
        `;
        break;
      }

      case "booking_declined_cc_notify": {
        if (!creatorProfile) throw new Error("Creator profile not found");
        recipients = [creatorProfile.email];
        subject = `Booking Declined — ${typedBooking.shoot_name} (${typedBooking.track_number})`;
        
        const outOfBudgetNote = typedBooking.decline_reason === "out_of_budget" 
          ? `<p style="color: #f59e0b; margin-top: 15px;"><strong>Note:</strong> Please speak to the Account Manager and resubmit with the correct budget.</p>`
          : "";
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Hi ${getGreeting(creatorProfile)},</h2>
            <p>Unfortunately, your booking was declined.</p>
            
            <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0;">
              <strong>Reason:</strong> ${formatDeclineReason(typedBooking.decline_reason)}
            </div>
            
            ${outOfBudgetNote}
            
            <p>View booking: <a href="${bookingLink}">View Details</a></p>
          </div>
        `;
        break;
      }

      case "booking_needs_confirmation_cc_notify": {
        if (!creatorProfile) throw new Error("Creator profile not found");
        recipients = [creatorProfile.email];
        subject = `Date Needed — Booking Approved (${typedBooking.shoot_name} / ${typedBooking.track_number})`;
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Hi ${getGreeting(creatorProfile)},</h2>
            <p>Your booking was approved, but the date/time is missing.</p>
            
            <p>Please add the date/time to confirm the booking and block the calendar:</p>
            
            <div style="margin: 30px 0; text-align: center;">
              <a href="${needsConfirmationLink}" style="display: inline-block; background: #3b82f6; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">Add Date & Time</a>
            </div>
            
            <p style="color: #666; font-size: 12px;">(No reminders will be sent.)</p>
          </div>
        `;
        break;
      }

      case "booking_updated_reapproval_am": {
        if (!amProfile) throw new Error("Account manager profile not found");
        recipients = [amProfile.email];
        subject = `Re-Approval Needed — Updated Booking (${typedBooking.shoot_name} / ${typedBooking.track_number})`;
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Hi ${getGreeting(amProfile)},</h2>
            <p>A booking you are reviewing has been updated and requires re-approval.</p>
            
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Content Creator:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${getGreeting(creatorProfile)}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Client:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.client}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.shoot_name}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Track Number:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.track_number}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot Length:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${formatDuration(typedBooking.shoot_duration)}</td></tr>
            </table>
            
            <h3 style="color: #333; margin-top: 20px;">Updated Gear Summary:</h3>
            <pre style="background: #f5f5f5; padding: 15px; border-radius: 5px; white-space: pre-wrap;">${generateGearSummary(typedBooking.booking_items)}</pre>
            
            <h3 style="color: #333; margin-top: 20px;">Updated Quote Summary:</h3>
            <table style="width: 100%; border-collapse: collapse; margin: 10px 0;">
              <tr><td style="padding: 8px 0;"><strong>Subtotal (ex VAT):</strong></td><td style="padding: 8px 0;">${formatCurrency(typedBooking.total_ex_vat)}</td></tr>
              <tr><td style="padding: 8px 0;"><strong>VAT (15%):</strong></td><td style="padding: 8px 0;">${formatCurrency(typedBooking.vat_amount)}</td></tr>
              <tr><td style="padding: 8px 0; font-size: 18px;"><strong>Total (inc VAT):</strong></td><td style="padding: 8px 0; font-size: 18px;"><strong>${formatCurrency(typedBooking.total_inc_vat)}</strong></td></tr>
            </table>
            
            <div style="margin: 30px 0; text-align: center;">
              <a href="${approvalLink}" style="display: inline-block; background: #22c55e; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin-right: 10px;">Re-Approve</a>
              <a href="${approvalLink}" style="display: inline-block; background: #ef4444; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px;">Decline</a>
            </div>
          </div>
        `;
        break;
      }

      case "xero_draft_created_admin_notify": {
        // Get all admin users
        const { data: adminRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "admin");

        if (adminRoles && adminRoles.length > 0) {
          const adminUserIds = adminRoles.map(r => r.user_id);
          const { data: adminProfiles } = await supabase
            .from("profiles")
            .select("email")
            .in("user_id", adminUserIds);
          
          if (adminProfiles) {
            recipients = adminProfiles.map(p => p.email);
          }
        }
        
        // Always include Austin
        if (!recipients.includes(AUSTIN_EMAIL)) {
          recipients.push(AUSTIN_EMAIL);
        }

        subject = `Xero Draft Created — ${typedBooking.shoot_name} (${typedBooking.track_number})`;
        
        const xeroRef = typedBooking.xero_invoice_id || "N/A";
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Xero Draft Invoice Created</h2>
            <p>A Xero Draft Invoice has been created for the approved booking.</p>
            
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Client:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.client}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Shoot:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.shoot_name}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Track Number:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${typedBooking.track_number}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Content Creator:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${getGreeting(creatorProfile)}</td></tr>
              <tr><td style="padding: 8px 0; border-bottom: 1px solid #eee;"><strong>Account Manager:</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #eee;">${getGreeting(amProfile)}</td></tr>
            </table>
            
            <h3 style="color: #333; margin-top: 20px;">Totals:</h3>
            <table style="width: 100%; border-collapse: collapse; margin: 10px 0;">
              <tr><td style="padding: 8px 0;"><strong>Subtotal (ex VAT):</strong></td><td style="padding: 8px 0;">${formatCurrency(typedBooking.total_ex_vat)}</td></tr>
              <tr><td style="padding: 8px 0;"><strong>VAT (15%):</strong></td><td style="padding: 8px 0;">${formatCurrency(typedBooking.vat_amount)}</td></tr>
              <tr><td style="padding: 8px 0; font-size: 18px;"><strong>Total (inc VAT):</strong></td><td style="padding: 8px 0; font-size: 18px;"><strong>${formatCurrency(typedBooking.total_inc_vat)}</strong></td></tr>
            </table>
            
            <p style="margin-top: 20px;"><strong>Xero Reference:</strong> ${xeroRef}</p>
          </div>
        `;
        break;
      }

      case "email_send_failed_alert": {
        // Get all admin users
        const { data: adminRoles } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "admin");

        if (adminRoles && adminRoles.length > 0) {
          const adminUserIds = adminRoles.map(r => r.user_id);
          const { data: adminProfiles } = await supabase
            .from("profiles")
            .select("email")
            .in("user_id", adminUserIds);
          
          if (adminProfiles) {
            recipients = adminProfiles.map(p => p.email);
          }
        }
        
        // Always include Austin
        if (!recipients.includes(AUSTIN_EMAIL)) {
          recipients.push(AUSTIN_EMAIL);
        }

        const failedEventType = additional_data?.failed_event_type || "Unknown";
        const errorMessage = additional_data?.error_message || "Unknown error";

        subject = `Email Send Failed — Valhalla Alert`;
        
        htmlBody = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #ef4444;">⚠️ Email Send Failure Alert</h2>
            <p>An email failed to send. Please investigate.</p>
            
            <div style="background: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0;">
              <p><strong>Event Type:</strong> ${failedEventType}</p>
              <p><strong>Booking ID:</strong> ${typedBooking.id}</p>
              <p><strong>Error:</strong> ${errorMessage}</p>
            </div>
            
            <p>View booking: <a href="${bookingLink}">View Details</a></p>
          </div>
        `;
        break;
      }

      default:
        throw new Error(`Unknown event type: ${event_type}`);
    }

    if (recipients.length === 0) {
      throw new Error("No recipients for email");
    }

    // Check idempotency - have we already sent this email?
    for (const recipientEmail of recipients) {
      const { data: existingEvent } = await supabase
        .from("email_events")
        .select("id")
        .eq("booking_id", booking_id)
        .eq("event_type", event_type)
        .eq("booking_version", bookingVersion.toISOString())
        .eq("recipient_email", recipientEmail)
        .eq("status", "sent")
        .maybeSingle();

      if (existingEvent) {
        console.log(`Email already sent for ${event_type} to ${recipientEmail} at version ${bookingVersion.toISOString()}`);
        continue;
      }

      // Check failure rate limiting for failure alerts
      if (event_type === "email_send_failed_alert") {
        const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
        const { data: recentFailureAlerts } = await supabase
          .from("email_events")
          .select("id")
          .eq("booking_id", booking_id)
          .eq("event_type", "email_send_failed_alert")
          .eq("recipient_email", recipientEmail)
          .gte("created_at", thirtyMinutesAgo.toISOString())
          .limit(1);

        if (recentFailureAlerts && recentFailureAlerts.length > 0) {
          console.log(`Skipping failure alert - already sent within 30 minutes`);
          continue;
        }
      }

      // Send email
      try {
        console.log(`Sending ${event_type} email to ${recipientEmail}`);
        
        const emailResponse = await resend.emails.send({
          from: `Valhalla <${FROM_EMAIL}>`,
          to: [recipientEmail],
          subject,
          html: htmlBody,
        });

        console.log(`Email sent successfully:`, emailResponse);

        // Log success
        await supabase.from("email_events").insert({
          booking_id,
          event_type,
          booking_version: bookingVersion.toISOString(),
          recipient_email: recipientEmail,
          status: "sent",
          provider_message_id: emailResponse.data?.id || null,
        });

      } catch (sendError: any) {
        console.error(`Failed to send email to ${recipientEmail}:`, sendError);

        // Log failure
        await supabase.from("email_events").insert({
          booking_id,
          event_type,
          booking_version: bookingVersion.toISOString(),
          recipient_email: recipientEmail,
          status: "failed",
          error_message: sendError.message || "Unknown error",
        });

        // Send failure alert (but not if we're already sending a failure alert)
        if (event_type !== "email_send_failed_alert") {
          // Fire and forget the failure alert
          fetch(`${supabaseUrl}/functions/v1/send-booking-email`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${supabaseServiceKey}`,
            },
            body: JSON.stringify({
              event_type: "email_send_failed_alert",
              booking_id,
              additional_data: {
                failed_event_type: event_type,
                error_message: sendError.message,
              },
            }),
          }).catch(err => console.error("Failed to send failure alert:", err));
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, recipients_count: recipients.length }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error: any) {
    console.error("Error in send-booking-email function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
