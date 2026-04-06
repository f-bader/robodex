import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import TextField from '@/components/ui/TextField';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { authApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { KeyIcon, MailIcon, ShieldIcon } from '@/components/ui/icons';

type SetupStep = 'recovery' | 'passkey' | 'email';

export default function SetupPage() {
  const [currentStep, setCurrentStep] = useState<SetupStep>('recovery');
  const [recoveryPhrase, setRecoveryPhrase] = useState('');
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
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

  const handleGeneratePhrase = async () => {
    setError('');
    setLoading(true);

    try {
      const response = await authApi.setupRecoveryPhrase();
      setRecoveryPhrase(response.recovery_phrase);
      setUserId(response.user_id);
      login();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      setError(error.response?.data?.error || 'Failed to generate recovery phrase');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryPhrase);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select the text for manual copy
    }
  };

  const handleRecoveryContinue = () => {
    setCurrentStep('passkey');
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
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      setError(error.response?.data?.error || 'Failed to register passkey');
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
      navigate('/');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      setError(error.response?.data?.error || 'Failed to save email configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleSkipEmail = () => {
    navigate('/');
  };

  const stepNum = currentStep === 'recovery' ? 1 : currentStep === 'passkey' ? 2 : 3;

  return (
    <div className="flex items-center justify-center min-h-screen bg-surface px-4">
      <Card variant="elevated" elevation={2} className="w-full max-w-md">
        {currentStep === 'recovery' && (
          <>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-4">
                <ShieldIcon size={28} />
              </div>
              <CardTitle className="text-2xl">Welcome to Robodex</CardTitle>
              <CardDescription>Step {stepNum} of 3: Save your recovery phrase</CardDescription>
              {/* Progress indicator */}
              <div className="flex gap-2 justify-center mt-4">
                {[1, 2, 3].map((s) => (
                  <div
                    key={s}
                    className={`h-1 w-12 rounded-full transition-colors ${
                      s <= stepNum ? 'bg-primary' : 'bg-outline/30'
                    }`}
                  />
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {!recoveryPhrase ? (
                  <>
                    <p className="text-sm text-on-surface-variant">
                      A recovery phrase will be generated that lets you regain access to your
                      account if you lose your passkey. You must save it in a safe place.
                    </p>
                    {error && (
                      <div className="p-3 rounded-[var(--radius-sm)] bg-error-container">
                        <p className="text-sm text-on-error-container">{error}</p>
                      </div>
                    )}
                    <Button
                      onClick={handleGeneratePhrase}
                      className="w-full"
                      disabled={loading}
                      size="lg"
                    >
                      {loading ? 'Generating...' : 'Generate Recovery Phrase'}
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-on-surface-variant">
                      Write down or copy this recovery phrase and store it somewhere safe.
                      It will not be shown again.
                    </p>

                    {/* Recovery phrase display */}
                    <div className="relative p-4 rounded-[var(--radius-md)] bg-surface-container border border-outline-variant">
                      <p className="font-mono text-lg text-on-surface text-center leading-relaxed select-all">
                        {recoveryPhrase}
                      </p>
                    </div>

                    <Button
                      variant="tonal"
                      onClick={handleCopy}
                      className="w-full"
                      size="sm"
                    >
                      {copied ? 'Copied!' : 'Copy to Clipboard'}
                    </Button>

                    {/* Confirmation checkbox */}
                    <label className="flex items-start gap-3 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={saved}
                        onChange={(e) => setSaved(e.target.checked)}
                        className="mt-0.5 w-5 h-5 rounded border-outline accent-primary cursor-pointer"
                      />
                      <span className="text-sm text-on-surface">
                        I have saved my recovery phrase in a safe place
                      </span>
                    </label>

                    {error && (
                      <div className="p-3 rounded-[var(--radius-sm)] bg-error-container">
                        <p className="text-sm text-on-error-container">{error}</p>
                      </div>
                    )}

                    <Button
                      onClick={handleRecoveryContinue}
                      className="w-full"
                      disabled={!saved}
                      size="lg"
                    >
                      Continue
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </>
        )}

        {currentStep === 'passkey' && (
          <>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-4">
                <KeyIcon size={28} />
              </div>
              <CardTitle className="text-2xl">Set up Passkey</CardTitle>
              <CardDescription>Step {stepNum} of 3: Register a passkey for secure login</CardDescription>
              <div className="flex gap-2 justify-center mt-4">
                {[1, 2, 3].map((s) => (
                  <div
                    key={s}
                    className={`h-1 w-12 rounded-full transition-colors ${
                      s <= stepNum ? 'bg-primary' : 'bg-outline/30'
                    }`}
                  />
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasskeySubmit} className="space-y-4">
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
                <Button type="submit" className="w-full" disabled={loading} size="lg">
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
              </form>
            </CardContent>
          </>
        )}

        {currentStep === 'email' && (
          <>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-4">
                <MailIcon size={28} />
              </div>
              <CardTitle className="text-2xl">Email Notifications</CardTitle>
              <CardDescription>Step {stepNum} of 3: Configure email notifications (optional)</CardDescription>
              <div className="flex gap-2 justify-center mt-4">
                {[1, 2, 3].map((s) => (
                  <div
                    key={s}
                    className={`h-1 w-12 rounded-full transition-colors ${
                      s <= stepNum ? 'bg-primary' : 'bg-outline/30'
                    }`}
                  />
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={emailConfig.emailEnabled}
                      onChange={(e) => setEmailConfig({ ...emailConfig, emailEnabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 rounded-full bg-outline/40 peer-checked:bg-primary transition-colors" />
                    <div className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-surface shadow-sm transition-transform peer-checked:translate-x-5 peer-checked:bg-on-primary" />
                  </div>
                  <span className="text-sm font-medium text-on-surface">
                    Enable email notifications
                  </span>
                </label>

                {emailConfig.emailEnabled && (
                  <>
                    <TextField
                      label="SMTP Host"
                      value={emailConfig.smtpHost}
                      onChange={(e) => setEmailConfig({ ...emailConfig, smtpHost: (e.target as HTMLInputElement).value })}
                      placeholder="smtp.gmail.com"
                      required={emailConfig.emailEnabled}
                    />
                    <TextField
                      label="SMTP Port"
                      type="number"
                      value={emailConfig.smtpPort}
                      onChange={(e) => setEmailConfig({ ...emailConfig, smtpPort: parseInt((e.target as HTMLInputElement).value) })}
                      required={emailConfig.emailEnabled}
                    />
                    <TextField
                      label="SMTP Username"
                      value={emailConfig.smtpUser}
                      onChange={(e) => setEmailConfig({ ...emailConfig, smtpUser: (e.target as HTMLInputElement).value })}
                      placeholder="your-email@gmail.com"
                      required={emailConfig.emailEnabled}
                    />
                    <TextField
                      label="SMTP Password"
                      type="password"
                      value={emailConfig.smtpPassword}
                      onChange={(e) => setEmailConfig({ ...emailConfig, smtpPassword: (e.target as HTMLInputElement).value })}
                      placeholder="App password"
                      required={emailConfig.emailEnabled}
                    />
                    <TextField
                      label="From Email"
                      type="email"
                      value={emailConfig.emailFrom}
                      onChange={(e) => setEmailConfig({ ...emailConfig, emailFrom: (e.target as HTMLInputElement).value })}
                      placeholder="noreply@yourdomain.com"
                      required={emailConfig.emailEnabled}
                    />
                  </>
                )}

                {error && (
                  <div className="p-3 rounded-[var(--radius-sm)] bg-error-container">
                    <p className="text-sm text-on-error-container">{error}</p>
                  </div>
                )}

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outlined"
                    className="flex-1"
                    onClick={handleSkipEmail}
                    disabled={loading}
                    size="lg"
                  >
                    Skip
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading} size="lg">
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
