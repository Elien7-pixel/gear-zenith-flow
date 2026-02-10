import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzV1BKjsHPeyOPj6P7jyfnCfiLRvMKgCQ2BRZjjtM-bEDwzN-TGycw3cm591U6_Q5eegg/exec";

// CORS: Restrict to specific allowed origins
const ALLOWED_ORIGINS = [
  "https://gear-zenith-flow.lovable.app",
  "http://localhost:8080",
  "http://localhost:5173",
];

// Security headers to protect against common attacks
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
};

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin || "") ? origin! : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  ...securityHeaders,
});

// Rate limiting: prevent spam/brute force attacks
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string, limit = 10, windowMs = 60000): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(userId);

  if (!record || now > record.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (record.count >= limit) return false;
  record.count++;
  return true;
}

// UUID validation
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface EmailRequest {
  type: string;
  recipientUserId: string;
  bookingId: string;
  actionUrl: string;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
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

    // Rate limit check: 10 requests per minute per user
    if (!checkRateLimit(user.id)) {
      return new Response(
        JSON.stringify({ success: false, error: "Too many requests. Please try again later." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payload: EmailRequest = await req.json();

    // Validate UUID format
    if (!UUID_REGEX.test(payload.bookingId)) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid booking ID format" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!UUID_REGEX.test(payload.recipientUserId)) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid recipient ID format" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Email notification request:", {
      type: payload.type,
      recipientUserId: payload.recipientUserId,
      bookingId: payload.bookingId,
    });

    // Get user email from auth.users (only accessible server-side with service role)
    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(
      payload.recipientUserId
    );

    if (userError || !userData?.user?.email) {
      console.error("Could not get user email:", userError);
      return new Response(
        JSON.stringify({ success: false, error: "Could not find user email" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const recipientEmail = userData.user.email;

    // Get user profile for name
    const { data: profile } = await supabase
      .from("profiles")
      .select("first_name, full_name")
      .eq("user_id", payload.recipientUserId)
      .single();

    const recipientName = profile?.first_name || profile?.full_name || "there";

    // Get booking details
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        shoot_name,
        client,
        track_number,
        shoot_date,
        shoot_duration,
        decline_reason,
        creator_id,
        account_manager_id,
        booking_items(gear(name))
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

    // Authorization check: verify caller has permission to send emails for this booking
    const isCreator = user.id === booking.creator_id;
    const isAccountManager = user.id === booking.account_manager_id;

    // Check if user is admin
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .single();

    const isAdmin = !!roleData;

    if (!isCreator && !isAccountManager && !isAdmin) {
      console.error("Authorization denied for user:", user.id);
      return new Response(
        JSON.stringify({ success: false, error: "Forbidden: No access to this booking" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const gearItems = (booking.booking_items as any[])?.map(item => item.gear?.name).filter(Boolean) || [];

    // Build the email payload for Google Script
    const emailPayload = {
      type: payload.type,
      recipientEmail,
      recipientName,
      bookingData: {
        shootName: booking.shoot_name,
        client: booking.client,
        trackNumber: booking.track_number,
        shootDate: booking.shoot_date,
        duration: booking.shoot_duration,
        declineReason: booking.decline_reason || undefined,
        gearItems,
      },
      actionUrl: payload.actionUrl,
    };

    console.log("Sending email:", {
      type: emailPayload.type,
      bookingId: payload.bookingId,
      recipientUserId: payload.recipientUserId,
    });

    // Send to Google Apps Script
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailPayload),
    });

    const result = await response.json();
    
    console.log("Google Script response:", result);

    if (!result.success) {
      throw new Error(result.error || "Failed to send email");
    }

    // Log email event to database
    await supabase.from("email_events").insert({
      booking_id: payload.bookingId,
      booking_version: new Date().toISOString(),
      event_type: payload.type as any,
      recipient_email: recipientEmail,
      recipient_user_id: payload.recipientUserId,
      status: "sent",
    }).then(({ error }) => {
      if (error) console.log("Email event logging (non-critical):", error.message);
    });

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
