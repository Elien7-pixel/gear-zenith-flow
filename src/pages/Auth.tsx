import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AuthForm } from '@/components/auth/AuthForm';
import { Loader2 } from 'lucide-react';

const dashboardPathForRole = (role: string) => {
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

export default function Auth() {
  const { user, role, isAuthReady } = useAuth();
  const navigate = useNavigate();

  // Redirect authenticated users away from /auth
  useEffect(() => {
    if (isAuthReady && user && role) {
      navigate(dashboardPathForRole(role), { replace: true });
    }
  }, [isAuthReady, user, role, navigate]);

  // Loading spinner while auth is hydrating OR while role is still resolving
  if (!isAuthReady || (user && !role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If already authenticated, redirect immediately
  if (user && role) {
    return <Navigate to={dashboardPathForRole(role)} replace />;
  }

  return <AuthForm />;
}
