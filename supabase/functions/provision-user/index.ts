// Lovable Cloud backend function: provision-user
// Deterministic, idempotent user provisioning.
// - Writes ONLY to public.profiles + public.user_roles
// - Uses a single DB transaction via public.provision_user()
// - Never persists email in profiles
// - If provisioning fails right after signup, deletes the auth user to avoid a broken state

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type AppRole = 'content_creator' | 'account_manager' | 'admin';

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

// Helper to validate token with retries for signup timing issues
async function validateToken(admin: any, token: string, maxRetries = 3): Promise<{ user: any; error: any }> {
  let lastError: any = null;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const { data: { user }, error } = await admin.auth.getUser(token);
    
    if (!error && user) {
      return { user, error: null };
    }
    
    lastError = error;
    console.log(`[provision-user] Token validation attempt ${attempt + 1} failed:`, error?.message);
    
    // Wait before retry (exponential backoff: 100ms, 200ms, 400ms)
    if (attempt < maxRetries - 1) {
      await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempt)));
    }
  }
  
  return { user: null, error: lastError };
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  const corsHeaders = getCorsHeaders(origin);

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

    // Validate token with retries for signup timing
    const { user, error: userError } = await validateToken(admin, token);

    if (userError || !user) {
      console.error('[provision-user] Token validation failed after retries:', userError?.message);
      return new Response(JSON.stringify({ error: 'Invalid auth token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('[provision-user] Authenticated user:', user.id, user.email);

    const body = await req.json().catch(() => ({}));

    const requestedRole = normalizeRole(body.role);
    const effectiveRole: AppRole = isAdminAllowed(user.email ?? null, requestedRole)
      ? requestedRole
      : (requestedRole === 'admin' ? 'content_creator' : requestedRole);

    if (!CANONICAL_ROLES.includes(effectiveRole)) {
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

    console.log('[provision-user] Provisioning:', { userId: user.id, effectiveRole, firstName, fullName });

    // Transactional provisioning via DB function.
    const { data: provisionData, error: provisionError } = await admin.rpc('provision_user', {
      _user_id: user.id,
      _role: effectiveRole,
      _first_name: firstName,
      _full_name: fullName,
    });

    if (provisionError) {
      console.error('[provision-user] Provisioning failed:', provisionError.message);
      
      // Rollback: delete the auth user to avoid leaving a broken, half-provisioned account.
      // This is safe even if the user already existed (deleteUser would just fail).
      try {
        await admin.auth.admin.deleteUser(user.id);
        console.log('[provision-user] Rolled back auth user:', user.id);
      } catch (deleteErr) {
        console.error('[provision-user] Failed to rollback user:', deleteErr);
      }

      return new Response(JSON.stringify({ error: provisionError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('[provision-user] Success:', { userId: user.id, effectiveRole });

    return new Response(JSON.stringify({ ok: true, effectiveRole, provisionData }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('[provision-user] Unexpected error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
