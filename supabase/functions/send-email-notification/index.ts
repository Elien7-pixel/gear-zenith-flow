import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzV1BKjsHPeyOPj6P7jyfnCfiLRvMKgCQ2BRZjjtM-bEDwzN-TGycw3cm591U6_Q5eegg/exec";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface EmailPayload {
  type: string;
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

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload: EmailPayload = await req.json();
    
    console.log("Sending email notification:", {
      type: payload.type,
      to: payload.recipientEmail,
      booking: payload.bookingData?.shootName,
    });

    // Send to Google Apps Script
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    
    console.log("Google Script response:", result);

    if (!result.success) {
      throw new Error(result.error || "Failed to send email");
    }

    // Log email event to database for idempotency tracking
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (payload.bookingData) {
      await supabase.from("email_events").insert({
        booking_id: payload.bookingData.trackNumber, // We'll use this as reference
        booking_version: new Date().toISOString(),
        event_type: payload.type as any,
        recipient_email: payload.recipientEmail,
        status: "sent",
      }).then(({ error }) => {
        if (error) console.log("Email event logging (non-critical):", error.message);
      });
    }

    return new Response(
      JSON.stringify({ success: true, message: "Email sent successfully" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error sending email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
