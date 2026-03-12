import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

type SetupStep = 'password' | 'passkey' | 'email';

export default function SetupPage() {
  const [currentStep, setCurrentStep] = useState<SetupStep>('password');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [passkeyName, setPasskeyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();

  // Email configuration state
  const [emailConfig, setEmailConfig] = useState({
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    emailFrom: '',
    emailEnabled: false,
  });

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const response = await authApi.setupPassword(password);
      setUserId(response.user_id);
      login(response.token);
      setCurrentStep('passkey');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to set password');
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!userId) {
      setError('User ID not found. Please restart setup.');
      return;
    }
    
    setLoading(true);

    try {
      await authApi.registerPasskey(userId, passkeyName || undefined);
      setCurrentStep('email');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to register passkey');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (emailConfig.emailEnabled) {
        await authApi.setupEmail(emailConfig);
      }
      // Setup is already complete after passkey registration
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save email configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleSkipEmail = async () => {
    setError('');
    setLoading(true);

    try {
      // Setup is already complete after passkey registration
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to complete setup');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <Card className="w-full max-w-md">
        {currentStep === 'password' && (
          <>
            <CardHeader>
              <CardTitle>Welcome to Robodex</CardTitle>
              <CardDescription>
                Step 1 of 3: Create a master password
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Password</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password (min 8 characters)"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Confirm Password</label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    required
                  />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Setting up...' : 'Continue'}
                </Button>
              </form>
            </CardContent>
          </>
        )}

        {currentStep === 'passkey' && (
          <>
            <CardHeader>
              <CardTitle>Set up Passkey</CardTitle>
              <CardDescription>
                Step 2 of 3: Register a passkey for secure login
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasskeySubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Passkey Name (optional)
                  </label>
                  <Input
                    type="text"
                    value={passkeyName}
                    onChange={(e) => setPasskeyName(e.target.value)}
                    placeholder="e.g., My Laptop, iPhone"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Give your passkey a name to identify it later
                  </p>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Registering...' : 'Register Passkey'}
                </Button>
              </form>
            </CardContent>
          </>
        )}

        {currentStep === 'email' && (
          <>
            <CardHeader>
              <CardTitle>Email Notifications</CardTitle>
              <CardDescription>
                Step 3 of 3: Configure email notifications (optional)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="emailEnabled"
                    checked={emailConfig.emailEnabled}
                    onChange={(e) =>
                      setEmailConfig({ ...emailConfig, emailEnabled: e.target.checked })
                    }
                    className="h-4 w-4"
                  />
                  <label htmlFor="emailEnabled" className="text-sm font-medium">
                    Enable email notifications
                  </label>
                </div>

                {emailConfig.emailEnabled && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-2">SMTP Host</label>
                      <Input
                        type="text"
                        value={emailConfig.smtpHost}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, smtpHost: e.target.value })
                        }
                        placeholder="smtp.gmail.com"
                        required={emailConfig.emailEnabled}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">SMTP Port</label>
                      <Input
                        type="number"
                        value={emailConfig.smtpPort}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, smtpPort: parseInt(e.target.value) })
                        }
                        placeholder="587"
                        required={emailConfig.emailEnabled}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">SMTP Username</label>
                      <Input
                        type="text"
                        value={emailConfig.smtpUser}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, smtpUser: e.target.value })
                        }
                        placeholder="your-email@gmail.com"
                        required={emailConfig.emailEnabled}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">SMTP Password</label>
                      <Input
                        type="password"
                        value={emailConfig.smtpPassword}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, smtpPassword: e.target.value })
                        }
                        placeholder="App password"
                        required={emailConfig.emailEnabled}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">From Email</label>
                      <Input
                        type="email"
                        value={emailConfig.emailFrom}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, emailFrom: e.target.value })
                        }
                        placeholder="noreply@yourdomain.com"
                        required={emailConfig.emailEnabled}
                      />
                    </div>
                  </>
                )}

                {error && <p className="text-sm text-destructive">{error}</p>}

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={handleSkipEmail}
                    disabled={loading}
                  >
                    Skip
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading ? 'Saving...' : 'Complete Setup'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
