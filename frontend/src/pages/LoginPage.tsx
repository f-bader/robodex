import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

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
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setError('Passkey authentication was cancelled');
      } else {
        setError(err.response?.data?.error || 'Failed to authenticate with passkey');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Welcome back</CardTitle>
          <CardDescription>Sign in to Robodex</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {error && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}
            <Button
              onClick={handlePasskeyLogin}
              className="w-full"
              disabled={loading}
              size="lg"
            >
              {loading ? 'Authenticating...' : 'Sign in with Passkey'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
