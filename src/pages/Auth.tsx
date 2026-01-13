import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AuthForm } from '@/components/auth/AuthForm';
import { Loader2 } from 'lucide-react';

export default function Auth() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  // Redirect authenticated users away from /auth
  useEffect(() => {
    if (!loading && user && role) {
      navigate('/', { replace: true });
    }
  }, [loading, user, role, navigate]);

  // Show loading spinner while auth is hydrating
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If already authenticated, redirect immediately
  if (user && role) {
    return <Navigate to="/" replace />;
  }

  return <AuthForm />;
}
