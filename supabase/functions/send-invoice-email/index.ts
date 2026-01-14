import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface InvoiceEmailRequest {
  bookingId: string;
}

interface GearItem {
  id: string;
  name: string;
  bundle_contents?: string | null;
  is_bundle?: boolean;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const webhookUrl = Deno.env.get("INVOICE_EMAIL_WEBHOOK_URL");
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Authenticate the request - require valid JWT token
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    
    if (!token) {
      console.error("Missing authorization token");
      return new Response(
        JSON.stringify({ success: false, error: "Missing authorization token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify the token and get the user
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      console.error("Invalid auth token:", authError?.message);
      return new Response(
        JSON.stringify({ success: false, error: "Invalid authorization token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Authenticated user:", user.id);

    if (!webhookUrl) {
      console.error("INVOICE_EMAIL_WEBHOOK_URL not configured");
      return new Response(
        JSON.stringify({ success: false, error: "Webhook URL not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload: InvoiceEmailRequest = await req.json();
    console.log("Invoice email request for booking:", payload.bookingId);

    // Get booking with all details
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        id,
        shoot_name,
        client,
        track_number,
        shoot_date,
        shoot_duration,
        total_ex_vat,
        vat_amount,
        total_inc_vat,
        creator_id,
        account_manager_id,
        invoice_email_sent_at,
        created_at
      `)
      .eq("id", payload.bookingId)
      .single();

    if (bookingError || !booking) {
      console.error("Could not get booking:", bookingError);
      return new Response(
        JSON.stringify({ success: false, error: "Could not find booking" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // IDEMPOTENCY CHECK: If email already sent, return success without sending again
    if (booking.invoice_email_sent_at) {
      console.log("Invoice email already sent at:", booking.invoice_email_sent_at);
      return new Response(
        JSON.stringify({ success: true, message: "Email already sent", alreadySent: true }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get account manager name
    const { data: amProfile } = await supabase
      .from("profiles")
      .select("first_name, full_name")
      .eq("user_id", booking.account_manager_id)
      .single();

    const accountManagerName = amProfile?.full_name || amProfile?.first_name || "Unknown";

    // Get content creator name
    const { data: ccProfile } = await supabase
      .from("profiles")
      .select("first_name, full_name")
      .eq("user_id", booking.creator_id)
      .single();

    const contentCreatorName = ccProfile?.full_name || ccProfile?.first_name || "Unknown";

    // Get booking items with gear details
    const { data: bookingItems, error: itemsError } = await supabase
      .from("booking_items")
      .select("gear_id, duration, price")
      .eq("booking_id", payload.bookingId);

    if (itemsError) {
      console.error("Could not get booking items:", itemsError);
    }

    // Get gear details
    const gearIds = bookingItems?.map(item => item.gear_id) || [];
    let gearData: GearItem[] = [];
    
    if (gearIds.length > 0) {
      const { data: gear } = await supabase
        .from("gear")
        .select("id, name, bundle_contents, is_bundle")
        .in("id", gearIds);
      
      gearData = gear || [];
    }

    // Build expanded gear list (expand bundles into their contents)
    const gearItems: string[] = [];
    const gearMap = new Map(gearData.map(g => [g.id, g]));

    bookingItems?.forEach(item => {
      const gear = gearMap.get(item.gear_id);
      if (gear) {
        if (gear.is_bundle && gear.bundle_contents) {
          // Add bundle name as header
          gearItems.push(`📦 ${gear.name}:`);
          // Expand bundle contents (comma or newline separated)
          const contents = gear.bundle_contents.split(/[,\n]/).map(s => s.trim()).filter(Boolean);
          contents.forEach(c => gearItems.push(`   • ${c}`));
        } else {
          gearItems.push(gear.name);
        }
      }
    });

    // Format duration
    const durationLabel = booking.shoot_duration === "full_day" ? "Full Day" : "Half Day";

    // Format date
    const shootDate = booking.shoot_date 
      ? new Date(booking.shoot_date).toLocaleDateString("en-ZA", { 
          weekday: "short", 
          day: "numeric", 
          month: "short", 
          year: "numeric" 
        })
      : "To be confirmed";

    // Build action URL
    const appUrl = Deno.env.get("SUPABASE_URL")?.replace(".supabase.co", "") || "";
    const actionUrl = `https://gear-zenith-flow.lovable.app/needs-invoice`;

    // Build email payload for Google Apps Script
    const emailPayload = {
      type: "booking_needs_invoice",
      recipientEmail: "nalize@zenithoptima.com",
      recipientName: "Nalize",
      bookingData: {
        bookingId: booking.id,
        accountManager: accountManagerName,
        contentCreator: contentCreatorName,
        shootDate: shootDate,
        client: booking.client,
        shootName: booking.shoot_name,
        jobBag: booking.track_number,
        duration: durationLabel,
        gearItems: gearItems,
        pricing: {
          subtotalExVat: booking.total_ex_vat || 0,
          vat: booking.vat_amount || 0,
          totalIncVat: booking.total_inc_vat || 0,
        },
      },
      actionUrl: actionUrl,
    };

    console.log("Sending invoice email to Nalize:", {
      shootName: booking.shoot_name,
      client: booking.client,
      gearCount: gearItems.length,
    });

    // Send to Google Apps Script
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailPayload),
    });

    const result = await response.json();
    console.log("Google Script response:", result);

    if (!result.success) {
      // Log error to database
      await supabase
        .from("bookings")
        .update({ invoice_email_error: result.error || "Failed to send email" })
        .eq("id", payload.bookingId);

      throw new Error(result.error || "Failed to send email");
    }

    // Mark email as sent (idempotency)
    const { error: updateError } = await supabase
      .from("bookings")
      .update({ 
        invoice_email_sent_at: new Date().toISOString(),
        invoice_email_error: null 
      })
      .eq("id", payload.bookingId);

    if (updateError) {
      console.error("Failed to update invoice_email_sent_at:", updateError);
    }

    console.log("Invoice email sent successfully for booking:", payload.bookingId);

    return new Response(
      JSON.stringify({ success: true, message: "Invoice email sent successfully" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error sending invoice email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
