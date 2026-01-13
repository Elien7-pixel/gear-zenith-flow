import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth, dashboardPathForRole } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Mountain, Loader2 } from 'lucide-react';
import type { AppRole } from '@/types/database';

const ADMIN_ALLOWLIST = new Set<string>(['gabriel@cineone.co.za', 'austin@cineone.co.za']);

const signInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signUpSchema = signInSchema.extend({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['content_creator', 'account_manager', 'admin'] as const, {
    required_error: 'Please select a role',
  }),
});

type SignInFormData = z.infer<typeof signInSchema>;
type SignUpFormData = z.infer<typeof signUpSchema>;

const ROLE_OPTIONS: { value: AppRole; label: string }[] = [
  { value: 'content_creator', label: 'Content Creator' },
  { value: 'account_manager', label: 'Account Manager' },
  { value: 'admin', label: 'Admin' },
];

const getRoleForUserId = async (userId: string): Promise<AppRole | null> => {
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) return null;
  return (data?.role as AppRole | undefined) ?? null;
};

export function AuthForm() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { signIn, signUp, user, role, isAuthReady } = useAuth();

  // If user becomes authenticated while on this form, redirect
  useEffect(() => {
    if (isAuthReady && user && role) {
      navigate(dashboardPathForRole(role), { replace: true });
    }
  }, [isAuthReady, user, role, navigate]);

  const signInForm = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const signUpForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', fullName: '', role: undefined },
  });

  const signupEmail = signUpForm.watch('email') ?? '';
  const canSelectAdmin = useMemo(() => {
    const e = signupEmail.trim().toLowerCase();
    return !!e && ADMIN_ALLOWLIST.has(e);
  }, [signupEmail]);

  const handleSignIn = async (data: SignInFormData) => {
    if (isLoading) return; // Prevent double submit
    setIsLoading(true);

    const { error } = await signIn(data.email, data.password);

    if (error) {
      setIsLoading(false);
      toast.error(error.message);
      return;
    }

    // REQUIRED: Confirm session exists before navigating
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session?.user) {
      setIsLoading(false);
      toast.error('Sign in succeeded but session not found. Please try again.');
      return;
    }

    const userId = sessionData.session.user.id;
    const dbRole = await getRoleForUserId(userId);

    setIsLoading(false);
    toast.success('Welcome back!');

    navigate(dashboardPathForRole(dbRole ?? 'content_creator'), { replace: true });
  };

  const handleSignUp = async (data: SignUpFormData) => {
    if (isLoading) return; // Prevent double submit
    setIsLoading(true);

    // Enforce allowlist for Admin UI selection
    const requestedRole = data.role as AppRole;
    if (requestedRole === 'admin' && !canSelectAdmin) {
      setIsLoading(false);
      toast.error('Admin signups are restricted. Please choose another role.');
      return;
    }

    const { error } = await signUp(data.email, data.password, data.fullName, requestedRole);

    if (error) {
      setIsLoading(false);
      const msg = error.message?.toLowerCase() ?? '';

      // REQUIRED UX: email already exists
      if (
        msg.includes('already registered') ||
        msg.includes('already been registered') ||
        msg.includes('user already registered') ||
        msg.includes('user already exists')
      ) {
        toast.error('This email already has an account. Please sign in.');
        signInForm.setValue('email', data.email);
        setIsSignUp(false);
        return;
      }

      toast.error(error.message);
      return;
    }

    // Confirm session exists before navigating
    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session?.user) {
      setIsLoading(false);
      toast.error('Account created but session not found. Please sign in.');
      signInForm.setValue('email', data.email);
      setIsSignUp(false);
      return;
    }

    const userId = sessionData.session.user.id;
    const dbRole = await getRoleForUserId(userId);

    setIsLoading(false);
    toast.success('Account created successfully!');

    navigate(dashboardPathForRole(dbRole ?? requestedRole), { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 rounded-full bg-secondary">
              <Mountain className="h-8 w-8 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl">Valhalla</CardTitle>
          <CardDescription>{isSignUp ? 'Create your account' : 'Sign in to your account'}</CardDescription>
        </CardHeader>
        <CardContent>
          {isSignUp ? (
            <form onSubmit={signUpForm.handleSubmit(handleSignUp)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" {...signUpForm.register('fullName')} placeholder="John Doe" />
                {signUpForm.formState.errors.fullName && (
                  <p className="text-sm text-destructive">{signUpForm.formState.errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...signUpForm.register('email')}
                  placeholder="you@company.com"
                />
                {signUpForm.formState.errors.email && (
                  <p className="text-sm text-destructive">{signUpForm.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  {...signUpForm.register('password')}
                  placeholder="••••••••"
                />
                {signUpForm.formState.errors.password && (
                  <p className="text-sm text-destructive">{signUpForm.formState.errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select
                  onValueChange={(value) => signUpForm.setValue('role', value as AppRole)}
                  value={signUpForm.watch('role')}
                >
                  <SelectTrigger id="role">
                    <SelectValue placeholder="Select your role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((option) => (
                      <SelectItem
                        key={option.value}
                        value={option.value}
                        disabled={option.value === 'admin' && !canSelectAdmin}
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {signUpForm.formState.errors.role && (
                  <p className="text-sm text-destructive">{signUpForm.formState.errors.role.message}</p>
                )}
                {!canSelectAdmin && (
                  <p className="text-xs text-muted-foreground">
                    Admin signups are restricted to approved emails.
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Account
              </Button>
            </form>
          ) : (
            <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...signInForm.register('email')} placeholder="you@company.com" />
                {signInForm.formState.errors.email && (
                  <p className="text-sm text-destructive">{signInForm.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  {...signInForm.register('password')}
                  placeholder="••••••••"
                />
                {signInForm.formState.errors.password && (
                  <p className="text-sm text-destructive">{signInForm.formState.errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign In
              </Button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Button variant="link" onClick={() => setIsSignUp(!isSignUp)} className="text-sm" disabled={isLoading}>
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
