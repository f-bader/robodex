import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { KeyIcon } from '@/components/ui/icons';

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    const reason = searchParams.get('reason');
    if (reason === 'ip_changed') {
      setError('Your IP address has changed. Please sign in again for security reasons.');
    }
  }, [searchParams]);

  const handlePasskeyLogin = async () => {
    setError('');
    setLoading(true);

    try {
      const response = await authApi.loginWithPasskey();
      login(response.token);
      navigate('/');
    } catch (err: unknown) {
      const error = err as { name?: string; response?: { data?: { error?: string } } };
      if (error.name === 'NotAllowedError') {
        setError('Passkey authentication was cancelled');
      } else {
        setError(error.response?.data?.error || 'Failed to authenticate with passkey');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-surface px-4">
      <Card variant="elevated" elevation={2} className="w-full max-w-md">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-4">
            <KeyIcon size={28} />
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Sign in to Robodex</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {error && (
              <div className="p-3 rounded-[var(--radius-sm)] bg-error-container">
                <p className="text-sm text-on-error-container">{error}</p>
              </div>
            )}
            <Button
              onClick={handlePasskeyLogin}
              className="w-full"
              disabled={loading}
              size="lg"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  <KeyIcon size={18} />
                  Sign in with Passkey
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
