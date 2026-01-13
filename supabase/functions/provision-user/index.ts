// Lovable Cloud backend function: provision-user
// Ensures profiles + user_roles rows exist deterministically.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type AppRole = 'content_creator' | 'account_manager' | 'admin';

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
const ADMIN_ALLOWLIST = new Set<string>([
  'gabriel@cineone.co.za',
  'austin@cineone.co.za',
]);

const isAdminAllowed = (email: string | null, requestedRole: AppRole) => {
  if (requestedRole !== 'admin') return true;
  if (!email) return false;
  return ADMIN_ALLOWLIST.has(email.toLowerCase());
};

Deno.serve(async (req) => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server not configured' }), { status: 500 });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return new Response(JSON.stringify({ error: 'Missing auth token' }), { status: 401 });
    }

    const {
      data: { user },
      error: userError,
    } = await admin.auth.getUser(token);

    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid auth token' }), { status: 401 });
    }

    const body = await req.json().catch(() => ({}));

    const requestedRole = normalizeRole(body.role);
    const effectiveRole: AppRole = isAdminAllowed(user.email ?? null, requestedRole)
      ? requestedRole
      : (requestedRole === 'admin' ? 'content_creator' : requestedRole);

    const fullName: string =
      (typeof body.fullName === 'string' && body.fullName.trim())
        ? body.fullName.trim()
        : (typeof (user.user_metadata as any)?.full_name === 'string' && (user.user_metadata as any).full_name.trim())
          ? (user.user_metadata as any).full_name.trim()
          : (user.email?.split('@')[0] ?? 'User');

    const firstName: string | null =
      (typeof body.firstName === 'string' && body.firstName.trim())
        ? body.firstName.trim()
        : getFirstName(fullName);

    // 1) Upsert profile row (idempotent)
    const { error: upsertProfileError } = await admin.from('profiles').upsert(
      {
        user_id: user.id,
        email: user.email,
        full_name: fullName,
        first_name: firstName,
      },
      { onConflict: 'user_id' }
    );

    if (upsertProfileError) {
      return new Response(JSON.stringify({ error: upsertProfileError.message }), { status: 500 });
    }

    // 2) Upsert role row (idempotent, one-role-per-user)
    // NOTE: roles are stored ONLY in public.user_roles (never on profiles).
    if (!CANONICAL_ROLES.includes(effectiveRole)) {
      return new Response(JSON.stringify({ error: 'Invalid role' }), { status: 400 });
    }

    const { error: upsertRoleError } = await admin.from('user_roles').upsert(
      {
        user_id: user.id,
        role: effectiveRole,
      },
      { onConflict: 'user_id' }
    );

    if (upsertRoleError) {
      return new Response(JSON.stringify({ error: upsertRoleError.message }), { status: 500 });
    }

    return new Response(JSON.stringify({ ok: true, effectiveRole }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
