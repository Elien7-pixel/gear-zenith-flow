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
import { Mountain, Loader2, Mail, CheckCircle } from 'lucide-react';
import type { AppRole } from '@/types/database';

const ADMIN_ALLOWLIST = new Set<string>(['gabriel@cineone.co.za', 'austin@cineone.co.za']);

const signInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Must contain an uppercase letter')
  .regex(/[a-z]/, 'Must contain a lowercase letter')
  .regex(/[0-9]/, 'Must contain a number');

const signUpSchema = signInSchema.extend({
  fullName: z.string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name too long')
    .regex(/^[a-zA-Z\s\-']+$/, 'Name contains invalid characters'),
  password: passwordSchema,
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
  const [showEmailConfirmation, setShowEmailConfirmation] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState('');
  const navigate = useNavigate();
  const { signIn, signUp, user, role, isAuthReady } = useAuth();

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
    if (isLoading) return;
    setIsLoading(true);

    const { error } = await signIn(data.email, data.password);

    if (error) {
      setIsLoading(false);
      toast.error(error.message);
      return;
    }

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
    if (isLoading) return;
    setIsLoading(true);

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

    const { data: sessionData } = await supabase.auth.getSession();

    if (!sessionData.session?.user) {
      // Email confirmation is required - show confirmation screen
      setIsLoading(false);
      setConfirmationEmail(data.email);
      setShowEmailConfirmation(true);
      return;
    }

    const userId = sessionData.session.user.id;
    const dbRole = await getRoleForUserId(userId);

    setIsLoading(false);
    toast.success('Account created successfully!');

    navigate(dashboardPathForRole(dbRole ?? requestedRole), { replace: true });
  };

  // Email confirmation screen
  if (showEmailConfirmation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 pointer-events-none" />

        <Card className="w-full max-w-md relative animate-scale-in border-border/50 shadow-2xl">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-6">
              <div className="p-4 rounded-2xl bg-green-500/10 ring-1 ring-green-500/20">
                <CheckCircle className="h-10 w-10 text-green-500" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold">Thank You for Signing Up!</CardTitle>
            <CardDescription className="text-muted-foreground">
              Your account has been created successfully
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 text-center space-y-6">
            <div className="p-4 bg-muted rounded-lg">
              <Mail className="h-12 w-12 mx-auto text-primary mb-4" />
              <p className="text-sm text-muted-foreground">
                We've sent a confirmation email to:
              </p>
              <p className="font-medium text-foreground mt-1">
                {confirmationEmail}
              </p>
            </div>

            <p className="text-sm text-muted-foreground">
              Please check your inbox and click the confirmation link to activate your account.
            </p>

            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setShowEmailConfirmation(false);
                setIsSignUp(false);
                signInForm.setValue('email', confirmationEmail);
              }}
            >
              Back to Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 pointer-events-none" />

      <Card className="w-full max-w-md relative animate-scale-in border-border/50 shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-6">
            <div className="p-4 rounded-2xl bg-primary/10 ring-1 ring-primary/20">
              <Mountain className="h-10 w-10 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">Valhalla</CardTitle>
          <CardDescription className="text-muted-foreground">
            {isSignUp ? 'Create your account' : 'Sign in to your account'}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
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
                <Input id="email" type="email" {...signUpForm.register('email')} placeholder="you@company.com" />
                {signUpForm.formState.errors.email && (
                  <p className="text-sm text-destructive">{signUpForm.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" {...signUpForm.register('password')} placeholder="••••••••" />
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
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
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
                <Input id="password" type="password" {...signInForm.register('password')} placeholder="••••••••" />
                {signInForm.formState.errors.password && (
                  <p className="text-sm text-destructive">{signInForm.formState.errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign In
              </Button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Button variant="link" onClick={() => setIsSignUp(!isSignUp)} className="text-sm text-muted-foreground hover:text-primary" disabled={isLoading}>
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
