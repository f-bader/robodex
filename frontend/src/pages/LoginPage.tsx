import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import TextField from '@/components/ui/TextField';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { KeyIcon, ShieldIcon } from '@/components/ui/icons';

type LoginView = 'passkey' | 'recovery' | 'register-passkey';

export default function LoginPage() {
  const [view, setView] = useState<LoginView>('passkey');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recoveryPhrase, setRecoveryPhrase] = useState('');
  const [passkeyName, setPasskeyName] = useState('');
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
      await authApi.loginWithPasskey();
      login();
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

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await authApi.verifyRecoveryPhrase(recoveryPhrase);
      login();
      setView('register-passkey');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      setError(error.response?.data?.error || 'Invalid recovery phrase');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await authApi.addPasskey(passkeyName || undefined);
      navigate('/');
    } catch (err: unknown) {
      const error = err as { name?: string; response?: { data?: { error?: string } } };
      if (error.name === 'NotAllowedError') {
        setError('Passkey registration was cancelled');
      } else {
        setError(error.response?.data?.error || 'Failed to register passkey');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSkipPasskey = () => {
    navigate('/');
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-surface px-4">
      <Card variant="elevated" elevation={2} className="w-full max-w-md">
        {view === 'passkey' && (
          <>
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
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setView('recovery'); setError(''); }}
                    className="text-sm text-primary hover:text-primary/80 transition-colors cursor-pointer"
                  >
                    Use recovery phrase
                  </button>
                </div>
              </div>
            </CardContent>
          </>
        )}

        {view === 'recovery' && (
          <>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-4">
                <ShieldIcon size={28} />
              </div>
              <CardTitle className="text-2xl">Recovery</CardTitle>
              <CardDescription>Enter your recovery phrase to sign in</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRecoverySubmit} className="space-y-4">
                <TextField
                  label="Recovery Phrase"
                  value={recoveryPhrase}
                  onChange={(e) => setRecoveryPhrase((e.target as HTMLInputElement).value)}
                  placeholder="word1 word2 word3 word4 word5 word6"
                  required
                />
                {error && (
                  <div className="p-3 rounded-[var(--radius-sm)] bg-error-container">
                    <p className="text-sm text-on-error-container">{error}</p>
                  </div>
                )}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || !recoveryPhrase.trim()}
                  size="lg"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    'Verify Recovery Phrase'
                  )}
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setView('passkey'); setError(''); setRecoveryPhrase(''); }}
                    className="text-sm text-primary hover:text-primary/80 transition-colors cursor-pointer"
                  >
                    Back to passkey sign in
                  </button>
                </div>
              </form>
            </CardContent>
          </>
        )}

        {view === 'register-passkey' && (
          <>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-4">
                <KeyIcon size={28} />
              </div>
              <CardTitle className="text-2xl">Register a Passkey</CardTitle>
              <CardDescription>
                Set up a new passkey to sign in next time
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRegisterPasskey} className="space-y-4">
                <TextField
                  label="Passkey Name (optional)"
                  value={passkeyName}
                  onChange={(e) => setPasskeyName((e.target as HTMLInputElement).value)}
                  placeholder="e.g., My Laptop, iPhone"
                  helperText="Give your passkey a name to identify it later"
                />
                {error && (
                  <div className="p-3 rounded-[var(--radius-sm)] bg-error-container">
                    <p className="text-sm text-on-error-container">{error}</p>
                  </div>
                )}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading}
                  size="lg"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                      Registering...
                    </>
                  ) : (
                    <>
                      <KeyIcon size={18} />
                      Register Passkey
                    </>
                  )}
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleSkipPasskey}
                    className="text-sm text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                  >
                    Skip for now
                  </button>
                </div>
              </form>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
