import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AppRole } from '@/types/database';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  /** True once initial supabase.auth.getSession() has completed at least once. */
  isAuthReady: boolean;
  /** Backwards-compatible alias for existing pages. */
  loading: boolean;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    role: AppRole
  ) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const dashboardPathForRole = (role: AppRole) => {
  switch (role) {
    case 'admin':
      return '/dashboard/admin';
    case 'account_manager':
      return '/dashboard/account-manager';
    case 'content_creator':
    default:
      return '/dashboard/content-creator';
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [roleLoading, setRoleLoading] = useState(false);

  // Flag to prevent ensureUserProvisioned from running with defaults during signup
  const signupInProgressRef = useRef(false);

  const fetchUserRole = async (userId: string): Promise<AppRole | null> => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('[useAuth] fetchUserRole error:', error.message);
      setRole(null);
      return null;
    }

    if (data?.role) {
      const r = data.role as AppRole;
      setRole(r);
      return r;
    }

    setRole(null);
    return null;
  };

  const getFirstNameFromFullName = (fullName: string) => {
    const name = fullName.trim();
    if (!name) return undefined;
    const first = name.split(/\s+/)[0];
    return first || undefined;
  };

  const provisionUser = async (
    params: { fullName?: string; firstName?: string; role: AppRole },
    accessToken?: string
  ) => {
    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined;
    console.log('[useAuth] provisionUser called with role:', params.role);

    const { data, error } = await supabase.functions.invoke('provision-user', {
      body: {
        fullName: params.fullName,
        firstName: params.firstName,
        role: params.role,
      },
      headers,
    });

    if (error) {
      const msg = (error as Error).message ?? String(error);
      console.error('[useAuth] provisionUser error:', msg);

      // If the backend says the token is invalid, we likely have a stale session
      // (e.g., auth user was deleted during rollback). Clear it immediately.
      if (msg.toLowerCase().includes('invalid auth token')) {
        try {
          await supabase.auth.signOut();
        } catch {
          // ignore
        }
        setRole(null);
      }

      throw error;
    }

    console.log('[useAuth] provisionUser response:', data);
    return data as { ok?: boolean; effectiveRole?: AppRole };
  };

  const ensureValidSessionUser = async () => {
    // Validate that the current access token maps to an existing auth user.
    // If not, we must clear the local session to avoid infinite loops / 401s.
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
      console.warn('[useAuth] Invalid session user; signing out:', error?.message ?? 'no user');
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
      setSession(null);
      setUser(null);
      setRole(null);
      return false;
    }

    return true;
  };

  const ensureUserProvisioned = async (u: User) => {
    // CRITICAL: If signup is in progress, signUp() handles provisioning with the correct role.
    // We only need to fetch the role here - do NOT provision with default content_creator.
    if (signupInProgressRef.current) {
      console.log('[useAuth] ensureUserProvisioned skipped (signup in progress)');
      // Just poll for the role to appear (signUp will create it)
      let attempts = 0;
      while (attempts < 10) {
        const r = await fetchUserRole(u.id);
        if (r) return;
        await new Promise((res) => setTimeout(res, 200));
        attempts++;
      }
      return;
    }

    // Check if profile exists
    const { data: profile } = await supabase
      .from('profiles')
      .select('user_id, first_name, full_name')
      .eq('user_id', u.id)
      .maybeSingle();

    // Always try to read role (canonical source)
    const currentRole = await fetchUserRole(u.id);

    const isMissingProfile = !profile;
    const isMissingRole = !currentRole;

    // If both exist, nothing to do
    if (!isMissingProfile && !isMissingRole) return;

    // Self-heal for login case: only proceed if truly missing
    const fallbackFullName = profile?.full_name?.trim()
      ? profile.full_name
      : u.email?.split('@')[0] || 'User';

    const fullName = profile?.full_name ?? fallbackFullName;
    const firstName = profile?.first_name ?? getFirstNameFromFullName(fullName ?? '') ?? undefined;

    const accessToken = (await supabase.auth.getSession()).data.session?.access_token;

    // For login self-heal, default to content_creator (safe)
    const desiredRole: AppRole = currentRole ?? 'content_creator';

    console.log('[useAuth] ensureUserProvisioned self-heal with role:', desiredRole);

    await provisionUser(
      {
        fullName,
        firstName,
        role: desiredRole,
      },
      accessToken
    );

    // Refresh role after provisioning
    await fetchUserRole(u.id);
  };

  const startPostAuthWork = (u: User) => {
    setRoleLoading(true);
    setTimeout(() => {
      void (async () => {
        try {
          const ok = await ensureValidSessionUser();
          if (!ok) return;
          await ensureUserProvisioned(u);
        } catch (err) {
          console.error('[useAuth] ensureUserProvisioned failed:', err);
          // For login, just try to fetch role directly
          await fetchUserRole(u.id);
        } finally {
          setRoleLoading(false);
        }
      })();
    }, 0);
  };

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // Only synchronous state updates here
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        startPostAuthWork(nextSession.user);
      } else {
        setRole(null);
        setRoleLoading(false);
      }

      setIsAuthReady(true);
    });

    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession?.user) {
          startPostAuthWork(initialSession.user);
        } else {
          setRole(null);
        }
      })
      .finally(() => {
        setIsAuthReady(true);
      });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName: string, selectedRole: AppRole) => {
    // Set flag BEFORE signup to prevent ensureUserProvisioned from running with defaults
    signupInProgressRef.current = true;

    try {
      const redirectUrl = `${window.location.origin}/`;

      console.log('[useAuth] signUp called with role:', selectedRole);

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectUrl,
        },
      });

      if (error) {
        console.error('[useAuth] supabase.auth.signUp error:', error.message);
        return { error };
      }

      const accessToken = data.session?.access_token;
      const createdUserId = data.session?.user?.id;

      if (!accessToken || !createdUserId) {
        return { error: new Error('Signup succeeded but session was not created. Please sign in.') };
      }

      // Provision with the SELECTED role - this is the critical call
      await provisionUser(
        {
          fullName,
          firstName: getFirstNameFromFullName(fullName),
          role: selectedRole,
        },
        accessToken
      );

      // Role should now exist; refresh and verify
      const savedRole = await fetchUserRole(createdUserId);
      console.log('[useAuth] signUp complete, savedRole:', savedRole);

      if (savedRole !== selectedRole) {
        console.warn('[useAuth] Role mismatch! Selected:', selectedRole, 'Saved:', savedRole);
      }

      return { error: null };
    } catch (err) {
      console.error('[useAuth] signUp provisioning failed:', err);
      // provision-user edge function performs rollback deletion of the auth user.
      // Make sure client session is cleared.
      await supabase.auth.signOut();
      setRole(null);
      return { error: new Error('Account created but setup failed. Please try again or contact admin.') };
    } finally {
      signupInProgressRef.current = false;
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRole(null);
  };

  const loading = useMemo(() => {
    // Global guard: app should not redirect until auth is ready AND role resolved for logged-in users.
    if (!isAuthReady) return true;
    if (user && (roleLoading || !role)) return true;
    return false;
  }, [isAuthReady, roleLoading, role, user]);

  return (
    <AuthContext.Provider value={{ user, session, role, isAuthReady, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export { dashboardPathForRole };
