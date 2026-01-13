import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AppRole } from '@/types/database';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string, role: AppRole) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserRole = async (userId: string) => {
    // Prefer the most recent role if duplicates exist
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data?.role) {
      setRole(data.role as AppRole);
      return data.role as AppRole;
    }

    setRole(null);
    return null;
  };

  const getNameFallback = (u: User) => {
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const fullNameFromMeta = (meta.full_name ?? meta.fullName) as string | undefined;
    if (fullNameFromMeta?.trim()) return fullNameFromMeta.trim();
    if (u.email?.includes('@')) return u.email.split('@')[0];
    return 'User';
  };

  const provisionUser = async (
    params: { fullName?: string; firstName?: string; role?: AppRole },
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
    return data as { effectiveRole?: AppRole };
  };

  const ensureUserProvisioned = async (u: User) => {
    // Check profile exists
    const { data: profile } = await supabase
      .from('profiles')
      .select('user_id, first_name, full_name')
      .eq('user_id', u.id)
      .maybeSingle();

    // Check role exists
    const currentRole = await fetchUserRole(u.id);

    const isMissingProfile = !profile;
    const isMissingRole = !currentRole;

    if (!isMissingProfile && !isMissingRole) return;

    await provisionUser(
      {
        fullName: profile?.full_name ?? getNameFallback(u),
        firstName: profile?.first_name ?? undefined,
        role: currentRole ?? 'content_creator',
      },
      (await supabase.auth.getSession()).data.session?.access_token
    );

    // Refresh role after provisioning
    await fetchUserRole(u.id);
  };

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        setTimeout(() => {
          void ensureUserProvisioned(session.user);
        }, 0);
      } else {
        setRole(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        void ensureUserProvisioned(session.user);
      }
      setLoading(false);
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
        data: {
          full_name: fullName,
        },
      },
    });

    if (error) {
      return { error };
    }

    // Deterministic provisioning: explicitly write profiles + user_roles via backend function
    // (Do not rely on auth metadata triggers.)
    const accessToken = data.session?.access_token;
    try {
      await provisionUser({ fullName, role: selectedRole }, accessToken);
      setRole(selectedRole);
    } catch {
      return { error: new Error('Failed to provision user records') };
    }

    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRole(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, role, loading, signUp, signIn, signOut }}>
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
