import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Mountain, Loader2 } from 'lucide-react';
import type { AppRole } from '@/types/database';

const signInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signUpSchema = signInSchema.extend({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['content_creator', 'account_manager'] as const, {
    required_error: 'Please select a role',
  }),
});

type SignInFormData = z.infer<typeof signInSchema>;
type SignUpFormData = z.infer<typeof signUpSchema>;

const ROLE_OPTIONS: { value: 'content_creator' | 'account_manager'; label: string }[] = [
  { value: 'content_creator', label: 'Content Creator' },
  { value: 'account_manager', label: 'Account Manager' },
];

export function AuthForm() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { signIn, signUp, user, role } = useAuth();

  // If user becomes authenticated while on this form, redirect
  useEffect(() => {
    if (user && role) {
      navigate('/', { replace: true });
    }
  }, [user, role, navigate]);

  const signInForm = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const signUpForm = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', fullName: '', role: undefined },
  });

  const handleSignIn = async (data: SignInFormData) => {
    if (isLoading) return; // Prevent double submit
    setIsLoading(true);

    const { error } = await signIn(data.email, data.password);

    if (error) {
      setIsLoading(false);
      toast.error(error.message);
      return;
    }

    // Confirm session exists before navigating
    const { data: sessionData } = await supabase.auth.getSession();
    setIsLoading(false);

    if (sessionData.session?.user) {
      toast.success('Welcome back!');
      navigate('/', { replace: true });
    } else {
      toast.error('Sign in succeeded but session not found. Please try again.');
    }
  };

  const handleSignUp = async (data: SignUpFormData) => {
    if (isLoading) return; // Prevent double submit
    setIsLoading(true);

    // Role is selected by user - Admin role is not available for self-assignment
    const { error } = await signUp(data.email, data.password, data.fullName, data.role as AppRole);

    if (error) {
      setIsLoading(false);
      // Handle "User already registered" gracefully
      const msg = error.message?.toLowerCase() ?? '';
      if (msg.includes('already registered') || msg.includes('already been registered')) {
        toast.error('This email already has an account. Please sign in.');
        // Pre-fill email and switch to sign-in form
        signInForm.setValue('email', data.email);
        setIsSignUp(false);
        return;
      }
      toast.error(error.message);
      return;
    }

    // Confirm session exists before navigating
    const { data: sessionData } = await supabase.auth.getSession();
    setIsLoading(false);

    if (sessionData.session?.user) {
      toast.success('Account created successfully!');
      navigate('/', { replace: true });
    } else {
      toast.error('Signup succeeded but session not found. Please sign in.');
      signInForm.setValue('email', data.email);
      setIsSignUp(false);
    }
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
          <CardDescription>
            {isSignUp ? 'Create your account' : 'Sign in to your account'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSignUp ? (
            <form onSubmit={signUpForm.handleSubmit(handleSignUp)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  {...signUpForm.register('fullName')}
                  placeholder="John Doe"
                />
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
                  onValueChange={(value) => signUpForm.setValue('role', value as 'content_creator' | 'account_manager')}
                  value={signUpForm.watch('role')}
                >
                  <SelectTrigger id="role">
                    <SelectValue placeholder="Select your role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {signUpForm.formState.errors.role && (
                  <p className="text-sm text-destructive">{signUpForm.formState.errors.role.message}</p>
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
                <Input
                  id="email"
                  type="email"
                  {...signInForm.register('email')}
                  placeholder="you@company.com"
                />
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
            <Button
              variant="link"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-sm"
            >
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
