// Lovable Cloud backend function: admin-user-maintenance
// Admin-only: list users, delete a user (full delete), or purge all except allowlist.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// CORS: Restrict to specific allowed origins
const ALLOWED_ORIGINS = [
  'https://valhalagear.vercel.app',
  'https://gear-zenith-flow.lovable.app',
  'http://localhost:8080',
  'http://localhost:5173',
];

// Security headers to protect against common attacks
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
};

const getCorsHeaders = (origin: string | null) => ({
  'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin || '') ? origin! : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  ...securityHeaders,
});

type AppRole = 'content_creator' | 'account_manager' | 'admin';

type Action = 'list_users' | 'delete_user' | 'purge_except';

type ListUser = {
  user_id: string;
  email: string | null;
  role: AppRole | null;
  full_name: string | null;
  first_name: string | null;
  has_profile: boolean;
};

const asLowerEmail = (email: unknown) =>
  typeof email === 'string' ? email.trim().toLowerCase() : null;

const assertAdminCaller = async (admin: any, callerUserId: string) => {
  const { data, error } = await admin
    .from('user_roles')
    .select('role')
    .eq('user_id', callerUserId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (data?.role !== 'admin') {
    const err: any = new Error('Forbidden');
    err.status = 403;
    throw err;
  }
};

const deleteUserEverywhere = async (admin: any, targetUserId: string) => {
  // Delete bookings where user is creator OR account manager
  const { data: bookings, error: bookingsError } = await admin
    .from('bookings')
    .select('id')
    .or(`creator_id.eq.${targetUserId},account_manager_id.eq.${targetUserId}`);

  if (bookingsError) throw new Error(bookingsError.message);

  const bookingIds = (bookings ?? []).map((b: any) => b.id as string);

  if (bookingIds.length > 0) {
    const { error: itemsError } = await admin.from('booking_items').delete().in('booking_id', bookingIds);
    if (itemsError) throw new Error(itemsError.message);

    const { error: bookingDeleteError } = await admin.from('bookings').delete().in('id', bookingIds);
    if (bookingDeleteError) throw new Error(bookingDeleteError.message);
  }

  // Notifications
  const { error: notifError } = await admin.from('notifications').delete().eq('user_id', targetUserId);
  if (notifError) throw new Error(notifError.message);

  // Email events
  const { error: emailEventsError } = await admin.from('email_events').delete().eq('recipient_user_id', targetUserId);
  if (emailEventsError) throw new Error(emailEventsError.message);

  // Roles + profile
  const { error: rolesError } = await admin.from('user_roles').delete().eq('user_id', targetUserId);
  if (rolesError) throw new Error(rolesError.message);

  const { error: profileError } = await admin.from('profiles').delete().eq('user_id', targetUserId);
  if (profileError) throw new Error(profileError.message);

  // Finally, delete from authentication system
  const { error: authDeleteError } = await admin.auth.admin.deleteUser(targetUserId);
  if (authDeleteError) throw new Error(authDeleteError.message);
};

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  const corsHeaders = getCorsHeaders(origin);

  // CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing auth token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const {
      data: { user: caller },
      error: callerError,
    } = await admin.auth.getUser(token);

    if (callerError || !caller) {
      return new Response(JSON.stringify({ error: 'Invalid auth token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await assertAdminCaller(admin, caller.id);

    const body = await req.json().catch(() => ({}));
    const action = body.action as Action;

    if (action === 'list_users') {
      // Get auth users (first page; enough for testing). Extend later if needed.
      const { data: authUsers, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listError) throw new Error(listError.message);

      const ids = (authUsers?.users ?? []).map((u: any) => u.id as string);

      const { data: profiles, error: profilesError } = await admin
        .from('profiles')
        .select('user_id, first_name, full_name')
        .in('user_id', ids);
      if (profilesError) throw new Error(profilesError.message);

      const { data: roles, error: rolesError } = await admin
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', ids);
      if (rolesError) throw new Error(rolesError.message);

      const profileById = new Map<string, any>((profiles ?? []).map((p: any) => [p.user_id, p]));
      const roleById = new Map<string, any>((roles ?? []).map((r: any) => [r.user_id, r]));

      const result: ListUser[] = (authUsers?.users ?? []).map((u: any) => {
        const p = profileById.get(u.id);
        const r = roleById.get(u.id);
        return {
          user_id: u.id,
          email: u.email ?? null,
          role: (r?.role ?? null) as AppRole | null,
          first_name: p?.first_name ?? null,
          full_name: p?.full_name ?? null,
          has_profile: !!p,
        };
      });

      return new Response(JSON.stringify({ users: result }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete_user') {
      const targetUserId = typeof body.user_id === 'string' ? body.user_id : null;
      if (!targetUserId) {
        return new Response(JSON.stringify({ error: 'user_id is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Prevent deleting self
      if (targetUserId === caller.id) {
        return new Response(JSON.stringify({ error: 'Cannot delete your own account' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      await deleteUserEverywhere(admin, targetUserId);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'purge_except') {
      const keepEmailsRaw = Array.isArray(body.keep_emails) ? body.keep_emails : [];
      const keepEmails = new Set<string>(keepEmailsRaw.map(asLowerEmail).filter(Boolean) as string[]);

      if (keepEmails.size === 0) {
        return new Response(JSON.stringify({ error: 'keep_emails must include at least one email' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: authUsers, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listError) throw new Error(listError.message);

      const toDelete = (authUsers?.users ?? [])
        .filter((u: any) => {
          const email = asLowerEmail(u.email);
          return email && !keepEmails.has(email);
        })
        .map((u: any) => ({ id: u.id as string, email: asLowerEmail(u.email) }));

      let deleted = 0;
      for (const u of toDelete) {
        await deleteUserEverywhere(admin, u.id);
        deleted++;
      }

      return new Response(JSON.stringify({ ok: true, deleted }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    const status = typeof e?.status === 'number' ? e.status : 500;
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
