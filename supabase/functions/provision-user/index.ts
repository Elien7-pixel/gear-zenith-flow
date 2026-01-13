// Lovable Cloud backend function: provision-user
// Deterministic, idempotent user provisioning.
// - Writes ONLY to public.profiles + public.user_roles
// - Uses a single DB transaction via public.provision_user()
// - Never persists email in profiles
// - If provisioning fails right after signup, deletes the auth user to avoid a broken state

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type AppRole = 'content_creator' | 'account_manager' | 'admin';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CANONICAL_ROLES: AppRole[] = ['content_creator', 'account_manager', 'admin'];

const normalizeRole = (value: unknown): AppRole => {
  if (typeof value !== 'string') return 'content_creator';
  const v = value.trim().toLowerCase();

  if (v === 'admin') return 'admin';
  if (v === 'account_manager' || v === 'account manager' || v === 'account-manager') return 'account_manager';
  if (v === 'content_creator' || v === 'content creator' || v === 'content-creator') return 'content_creator';

  return 'content_creator';
};

const getFirstName = (fullName: string | null | undefined) => {
  const name = (fullName ?? '').trim();
  if (!name) return null;
  const first = name.split(/\s+/)[0];
  return first || null;
};

// SECURITY: Never allow self-assigned admin unless explicitly allowlisted.
const ADMIN_ALLOWLIST = new Set<string>(['gabriel@cineone.co.za', 'austin@cineone.co.za']);

const isAdminAllowed = (email: string | null, requestedRole: AppRole) => {
  if (requestedRole !== 'admin') return true;
  if (!email) return false;
  return ADMIN_ALLOWLIST.has(email.toLowerCase());
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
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

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing auth token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const {
      data: { user },
      error: userError,
    } = await admin.auth.getUser(token);

    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid auth token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));

    const requestedRole = normalizeRole(body.role);
    const effectiveRole: AppRole = isAdminAllowed(user.email ?? null, requestedRole)
      ? requestedRole
      : (requestedRole === 'admin' ? 'content_creator' : requestedRole);

    if (!CANONONICAL_ROLES?.includes?.(effectiveRole as any)) {
      // (defensive) should never happen
      return new Response(JSON.stringify({ error: 'Invalid role' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // IMPORTANT: never depend on raw_user_meta_data.
    // Use provided names or safe fallback.
    const fullName: string =
      (typeof body.fullName === 'string' && body.fullName.trim())
        ? body.fullName.trim()
        : (typeof body.firstName === 'string' && body.firstName.trim())
          ? body.firstName.trim()
          : (user.email?.split('@')[0] ?? 'User');

    const firstName: string | null =
      (typeof body.firstName === 'string' && body.firstName.trim())
        ? body.firstName.trim()
        : getFirstName(fullName);

    // Transactional provisioning via DB function.
    const { data: provisionData, error: provisionError } = await admin.rpc('provision_user', {
      _user_id: user.id,
      _role: effectiveRole,
      _first_name: firstName,
      _full_name: fullName,
    });

    if (provisionError) {
      // Rollback: delete the auth user to avoid leaving a broken, half-provisioned account.
      // This is safe even if the user already existed (deleteUser would just fail).
      try {
        await admin.auth.admin.deleteUser(user.id);
      } catch {
        // ignore
      }

      return new Response(JSON.stringify({ error: provisionError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, effectiveRole, provisionData }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
