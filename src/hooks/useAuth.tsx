import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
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

  const fetchUserRole = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      setRole(null);
      return null;
    }

    if (data?.role) {
      setRole(data.role as AppRole);
      return data.role as AppRole;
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
    const { data, error } = await supabase.functions.invoke('provision-user', {
      body: {
        fullName: params.fullName,
        firstName: params.firstName,
        role: params.role,
      },
      headers,
    });

    if (error) throw error;
    return data as { ok?: boolean; effectiveRole?: AppRole };
  };

  const ensureUserProvisioned = async (u: User) => {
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

    if (!isMissingProfile && !isMissingRole) return;

    const fallbackFullName = profile?.full_name?.trim()
      ? profile.full_name
      : (u.email?.split('@')[0] ? u.email.split('@')[0] : 'User');

    const fullName = profile?.full_name ?? fallbackFullName;
    const firstName = profile?.first_name ?? getFirstNameFromFullName(fullName ?? '') ?? undefined;

    const accessToken = (await supabase.auth.getSession()).data.session?.access_token;

    // If role is missing, default to content_creator (safe default)
    const desiredRole: AppRole = (currentRole ?? 'content_creator') as AppRole;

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
          await ensureUserProvisioned(u);
        } catch {
          // Keep UI stable; provisioning failures are surfaced during signup.
          // For login, we just fall back to role fetch.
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
    const redirectUrl = `${window.location.origin}/`;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
      },
    });

    if (error) return { error };

    const accessToken = data.session?.access_token;
    const createdUserId = data.session?.user?.id;

    if (!accessToken || !createdUserId) {
      // Should not happen in this environment; keep message actionable.
      return { error: new Error('Signup succeeded but session was not created. Please sign in.') };
    }

    try {
      await provisionUser(
        {
          fullName,
          firstName: getFirstNameFromFullName(fullName),
          role: selectedRole,
        },
        accessToken
      );

      // Role should now exist; refresh
      await fetchUserRole(createdUserId);
      return { error: null };
    } catch {
      // provision-user edge function performs rollback deletion of the auth user.
      // Make sure client session is cleared.
      await supabase.auth.signOut();
      setRole(null);
      return { error: new Error('Account created but setup failed. Please try again or contact admin.') };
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
