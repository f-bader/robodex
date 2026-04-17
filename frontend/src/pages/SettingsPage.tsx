import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authApi, settingsApi, backupApi, tagApi, attributeApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import TextField from '@/components/ui/TextField';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Chip from '@/components/ui/Chip';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@/components/ui/Dialog';
import { showSnackbar } from '@/components/ui/Snackbar';
import EmptyState from '@/components/ui/EmptyState';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import WhereMyMvpsTokenDialog from '@/components/WhereMyMvpsTokenDialog';
import { useAuth } from '@/contexts/AuthContext';
import {
  KeyIcon, ShieldIcon, MailIcon, DatabaseIcon, TrashIcon,
  TagIcon, PlusIcon, DeleteIcon, DownloadIcon, LogOutIcon, RestoreIcon, UploadIcon,
  RefreshIcon, EventIcon, InsightsIcon, PaletteIcon,
} from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/hooks/useTheme';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();

  // Delete confirmations
  const [deleteTarget, setDeleteTarget] = useState<{ type: string; id: string; name: string } | null>(null);
  const [whereMyMvpsDialogOpen, setWhereMyMvpsDialogOpen] = useState(false);

  // Passkeys
  const [newPasskeyName, setNewPasskeyName] = useState('');
  const { data: passkeys } = useQuery({
    queryKey: ['passkeys'],
    queryFn: () => authApi.getPasskeys(),
  });

  const addPasskeyMutation = useMutation({
    mutationFn: (name: string) => authApi.addPasskey(name || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passkeys'] });
      setNewPasskeyName('');
      showSnackbar({ message: 'Passkey added', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to add passkey', type: 'error' });
    },
  });

  const deletePasskeyMutation = useMutation({
    mutationFn: (id: string) => authApi.deletePasskey(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passkeys'] });
      showSnackbar({ message: 'Passkey deleted', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to delete passkey', type: 'error' });
    },
  });

  // Recovery phrase
  const [recoveryPhrase, setRecoveryPhrase] = useState<string | null>(null);
  const [showRecoveryDialog, setShowRecoveryDialog] = useState(false);

  const regenerateRecoveryMutation = useMutation({
    mutationFn: () => authApi.regenerateRecoveryPhrase(),
    onSuccess: (data) => {
      setRecoveryPhrase(data.recovery_phrase);
      setShowRecoveryDialog(true);
      showSnackbar({ message: 'Recovery phrase regenerated', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to regenerate recovery phrase', type: 'error' });
    },
  });

  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  // Sessions
  const { data: sessions } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => authApi.getSessions(),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      showSnackbar({ message: 'Session revoked', type: 'success' });
    },
  });

  const revokeOtherSessionsMutation = useMutation({
    mutationFn: () => authApi.revokeOtherSessions(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      showSnackbar({ message: 'All other sessions revoked', type: 'success' });
    },
  });

  // Settings
  const { data: existingSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const { data: whereMyMvpsStatus } = useQuery({
    queryKey: ['wheremymvps-status'],
    queryFn: () => settingsApi.getWhereMyMvpsStatus(),
  });

  const defaultEmailConfig = {
    smtpHost: existingSettings?.smtp_host || '',
    smtpPort: existingSettings?.smtp_port || 587,
    smtpUser: existingSettings?.smtp_user || '',
    smtpPassword: existingSettings?.smtp_password || '',
    emailFrom: existingSettings?.smtp_from || '',
    emailEnabled: !!existingSettings?.email_notifications_enabled,
  };

  const defaultLlmConfig = {
    llmProvider: existingSettings?.llm_provider || '',
    llmApiKey: existingSettings?.llm_api_key || '',
    llmModel: existingSettings?.llm_model || '',
    llmBaseUrl: existingSettings?.llm_base_url || '',
    llmKeyFactsPrompt: existingSettings?.llm_key_facts_prompt || '',
    llmFunFactsPrompt: existingSettings?.llm_fun_facts_prompt || '',
    llmSuggestionModel: existingSettings?.llm_suggestion_model || '',
  };

  const [emailConfig, setEmailConfig] = useState(defaultEmailConfig);
  const [llmConfig, setLlmConfig] = useState(defaultLlmConfig);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  if (existingSettings && !settingsLoaded) {
    setSettingsLoaded(true);
    setEmailConfig(defaultEmailConfig);
    setLlmConfig(defaultLlmConfig);
  }

  const updateSettingsMutation = useMutation({
    mutationFn: () => settingsApi.update(emailConfig),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      showSnackbar({ message: 'Settings saved', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to save settings', type: 'error' });
    },
  });

  const updateLlmSettingsMutation = useMutation({
    mutationFn: () => settingsApi.update(llmConfig),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      showSnackbar({ message: 'AI settings saved', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to save AI settings', type: 'error' });
    },
  });

  // Backups
  const { data: backups } = useQuery({
    queryKey: ['backups'],
    queryFn: () => backupApi.getAll(),
  });

  const createBackupMutation = useMutation({
    mutationFn: () => backupApi.create(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
      showSnackbar({ message: 'Backup created', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to create backup', type: 'error' });
    },
  });

  const deleteBackupMutation = useMutation({
    mutationFn: (id: number) => backupApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
      showSnackbar({ message: 'Backup deleted', type: 'success' });
    },
  });

  const [restoreTarget, setRestoreTarget] = useState<{ id: number; name: string } | null>(null);

  const restoreBackupMutation = useMutation({
    mutationFn: (id: number) => backupApi.restore(id),
    onSuccess: () => {
      queryClient.invalidateQueries();
      setRestoreTarget(null);
      showSnackbar({ message: 'Backup restored successfully. The page will reload.', type: 'success' });
      // Reload the page after a short delay so the user sees the snackbar
      setTimeout(() => window.location.reload(), 1500);
    },
    onError: () => {
      setRestoreTarget(null);
      showSnackbar({ message: 'Failed to restore backup', type: 'error' });
    },
  });

  // Upload backup
  const backupFileInputRef = useRef<HTMLInputElement>(null);

  const uploadBackupMutation = useMutation({
    mutationFn: (file: File) => backupApi.upload(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
      showSnackbar({ message: 'Backup uploaded', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to upload backup', type: 'error' });
    },
  });

  const handleBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadBackupMutation.mutate(file);
    }
    // Reset the input so the same file can be re-selected
    e.target.value = '';
  };

  // Tags
  const { data: tags } = useQuery({
    queryKey: ['tags'],
    queryFn: () => tagApi.getAll(),
  });

  const deleteTagMutation = useMutation({
    mutationFn: (id: string) => tagApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      showSnackbar({ message: 'Tag deleted', type: 'success' });
    },
  });

  // Personal Attributes
  const { data: attributes } = useQuery({
    queryKey: ['attributes'],
    queryFn: () => attributeApi.getAll(),
  });

  const deleteAttributeMutation = useMutation({
    mutationFn: (id: string) => attributeApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attributes'] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      showSnackbar({ message: 'Attribute deleted', type: 'success' });
    },
  });

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    const { type, id } = deleteTarget;
    if (type === 'passkey') deletePasskeyMutation.mutate(id);
    else if (type === 'backup') deleteBackupMutation.mutate(parseInt(id));
    else if (type === 'tag') deleteTagMutation.mutate(id);
    else if (type === 'attribute') deleteAttributeMutation.mutate(id);
    setDeleteTarget(null);
  };

  return (
    <Layout>
      <AppBar
        title="Settings"
        actions={
          <Button variant="text" size="sm" className="text-error" onClick={logout}>
            <LogOutIcon size={16} />
            Sign Out
          </Button>
        }
      />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Appearance */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PaletteIcon size={20} />
              Appearance
            </CardTitle>
            <CardDescription>
              Choose your preferred color theme
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              {([
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ] as { value: Theme; label: string }[]).map((option) => (
                <button
                  key={option.value}
                  onClick={() => setTheme(option.value)}
                  className={`px-4 h-9 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                    theme === option.value
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-on-surface-variant hover:bg-on-surface/8'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Passkeys */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyIcon size={20} />
              Passkeys
            </CardTitle>
            <CardDescription>
              Manage your passkeys for secure authentication
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {passkeys && passkeys.length > 0 ? (
                passkeys.map((passkey) => (
                  <div
                    key={passkey.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[var(--radius-md)] bg-surface-container"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-on-surface truncate">
                        {passkey.device_name || 'Unnamed Passkey'}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Created {formatDate(passkey.created_at)}
                        {passkey.last_used_at && ` -- Last used ${formatDate(passkey.last_used_at)}`}
                      </p>
                    </div>
                    <button
                      onClick={() => setDeleteTarget({ type: 'passkey', id: passkey.id.toString(), name: passkey.device_name || 'this passkey' })}
                      className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-error/8 text-on-surface-variant hover:text-error transition-colors cursor-pointer flex-shrink-0"
                      title="Delete passkey"
                    >
                      <DeleteIcon size={16} />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-on-surface-variant py-2">No passkeys registered</p>
              )}
            </div>

            <div className="flex gap-2 pt-4 mt-4 border-t border-outline-variant/50">
              <div className="flex-1">
                <input
                  placeholder="Passkey name (optional)"
                  value={newPasskeyName}
                  onChange={(e) => setNewPasskeyName(e.target.value)}
                  className="w-full h-10 px-3 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                />
              </div>
              <Button variant="tonal" onClick={() => addPasskeyMutation.mutate(newPasskeyName)}>
                <PlusIcon size={16} />
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Recovery Phrase */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldIcon size={20} />
              Recovery Phrase
            </CardTitle>
            <CardDescription>
              Your recovery phrase lets you regain access if you lose all passkeys
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-on-surface-variant mb-4">
              If you suspect your recovery phrase has been compromised, regenerate it. The old phrase will stop working immediately.
            </p>
            <Button
              variant="tonal"
              onClick={() => setConfirmRegenerate(true)}
            >
              <RefreshIcon size={16} />
              Regenerate Recovery Phrase
            </Button>
          </CardContent>
        </Card>

        {/* Active Sessions */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldIcon size={20} />
              Active Sessions
            </CardTitle>
            <CardDescription>
              Manage your active login sessions across devices
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {sessions && sessions.length > 0 ? (
                <>
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[var(--radius-md)] bg-surface-container"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-on-surface truncate">
                          {session.device_info || 'Unknown Device'}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          Last active {formatDate(session.last_activity)}
                        </p>
                      </div>
                      <Button
                        variant="text"
                        size="sm"
                        className="text-error flex-shrink-0"
                        onClick={() => revokeSessionMutation.mutate(session.id.toString())}
                      >
                        Revoke
                      </Button>
                    </div>
                  ))}
                  {sessions.length > 1 && (
                    <div className="pt-3 mt-2 border-t border-outline-variant/50">
                      <Button
                        variant="outlined"
                        size="sm"
                        onClick={() => revokeOtherSessionsMutation.mutate()}
                      >
                        Revoke All Other Sessions
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-on-surface-variant py-2">No active sessions</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Email Notifications */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MailIcon size={20} />
              Email Notifications
            </CardTitle>
            <CardDescription>
              Configure email notifications for reconnect reminders
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <TextField
                      label="SMTP Host"
                      value={emailConfig.smtpHost}
                      onChange={(e) => setEmailConfig({ ...emailConfig, smtpHost: (e.target as HTMLInputElement).value })}
                      placeholder="smtp.gmail.com"
                    />
                    <TextField
                      label="SMTP Port"
                      type="number"
                      value={emailConfig.smtpPort}
                      onChange={(e) => setEmailConfig({ ...emailConfig, smtpPort: parseInt((e.target as HTMLInputElement).value) })}
                    />
                  </div>

                  <TextField
                    label="SMTP Username"
                    value={emailConfig.smtpUser}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpUser: (e.target as HTMLInputElement).value })}
                    placeholder="your-email@gmail.com"
                  />

                  <TextField
                    label="SMTP Password"
                    type="password"
                    value={emailConfig.smtpPassword}
                    onChange={(e) => setEmailConfig({ ...emailConfig, smtpPassword: (e.target as HTMLInputElement).value })}
                    placeholder="App password"
                  />

                  <TextField
                    label="From Email"
                    type="email"
                    value={emailConfig.emailFrom}
                    onChange={(e) => setEmailConfig({ ...emailConfig, emailFrom: (e.target as HTMLInputElement).value })}
                    placeholder="noreply@yourdomain.com"
                  />
                </>
              )}

              <Button variant="tonal" onClick={() => updateSettingsMutation.mutate()}>
                Save Settings
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Backups */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <EventIcon size={20} />
              Events
            </CardTitle>
            <CardDescription>
              Automatically link new contacts to events happening today
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={existingSettings?.auto_link_events ?? true}
                  onChange={(e) => {
                    settingsApi.update({ autoLinkEvents: e.target.checked }).then(() => {
                      queryClient.invalidateQueries({ queryKey: ['settings'] });
                      showSnackbar({ message: 'Setting updated', type: 'success' });
                    });
                  }}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 rounded-full bg-outline/40 peer-checked:bg-primary transition-colors" />
                <div className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-surface shadow-sm transition-transform peer-checked:translate-x-5 peer-checked:bg-on-primary" />
              </div>
              <span className="text-sm font-medium text-on-surface">
                Auto-link new contacts to current events
              </span>
            </label>
            <p className="text-xs text-on-surface-variant mt-2 ml-14">
              When enabled, newly created contacts are automatically added as attendees to events that are happening today.
            </p>
          </CardContent>
        </Card>

        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyIcon size={20} />
              WhereMyMVPs
            </CardTitle>
            <CardDescription>
              Manage the token used for conference import and automatic event enrichment
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="rounded-[var(--radius-md)] bg-surface-container px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-on-surface">
                      {whereMyMvpsStatus?.valid ? 'Connected' : whereMyMvpsStatus?.configured ? 'Needs attention' : 'Not configured'}
                    </p>
                    <p className="text-xs text-on-surface-variant mt-1">
                      {whereMyMvpsStatus?.source === 'demo_env'
                        ? 'Managed by the server environment in demo mode.'
                        : 'Stored securely on the server and refreshed automatically before expiry.'}
                    </p>
                  </div>
                  <div className={`text-xs font-medium px-2 py-1 rounded-full ${whereMyMvpsStatus?.valid ? 'bg-primary/12 text-primary' : 'bg-error/12 text-error'}`}>
                    {whereMyMvpsStatus?.valid ? 'Active' : 'Inactive'}
                  </div>
                </div>
                {whereMyMvpsStatus?.expires_at && (
                  <p className="text-xs text-on-surface-variant mt-3">
                    Expires: {formatDate(whereMyMvpsStatus.expires_at)}
                  </p>
                )}
                {whereMyMvpsStatus?.message && (
                  <p className={`text-xs mt-3 ${whereMyMvpsStatus.valid ? 'text-on-surface-variant' : 'text-error'}`}>
                    {whereMyMvpsStatus.message}
                  </p>
                )}
                <div className="mt-3 space-y-2 text-xs text-on-surface-variant">
                  <p>
                    With a valid token, Robodex can preview and import conferences from{' '}
                    <a
                      href="https://wheremymvps.at"
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      wheremymvps.at
                    </a>{' '}
                    and suggest matching conferences while you create a new event.
                  </p>
                  <p>
                    Import powered by wheremymvps.at with big thanks to Graham Gold.
                  </p>
                </div>
              </div>

              {whereMyMvpsStatus?.can_manage_in_ui && (
                <Button variant="tonal" onClick={() => setWhereMyMvpsDialogOpen(true)}>
                  {whereMyMvpsStatus.configured ? 'Replace Token' : 'Add Token'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* AI / LLM */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <InsightsIcon size={20} />
              AI Insights
            </CardTitle>
            <CardDescription>
              Configure an LLM provider to generate key facts about your contacts
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-on-surface-variant mb-1.5">Provider</label>
                <select
                  value={llmConfig.llmProvider}
                  onChange={(e) => setLlmConfig({ ...llmConfig, llmProvider: e.target.value })}
                  className="w-full h-10 px-3 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                >
                  <option value="">Select a provider...</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="ollama">Ollama (local)</option>
                </select>
              </div>

              {llmConfig.llmProvider && (
                <>
                  {llmConfig.llmProvider !== 'ollama' && (
                    <TextField
                      label="API Key"
                      type="password"
                      value={llmConfig.llmApiKey}
                      onChange={(e) => setLlmConfig({ ...llmConfig, llmApiKey: (e.target as HTMLInputElement).value })}
                      placeholder={llmConfig.llmProvider === 'openai' ? 'sk-...' : 'sk-ant-...'}
                    />
                  )}

                  <TextField
                    label="Model"
                    value={llmConfig.llmModel}
                    onChange={(e) => setLlmConfig({ ...llmConfig, llmModel: (e.target as HTMLInputElement).value })}
                    placeholder={
                      llmConfig.llmProvider === 'openai' ? 'gpt-5.4-nano' :
                      llmConfig.llmProvider === 'anthropic' ? 'claude-haiku-4-5' :
                      'llama3'
                    }
                    helperText="Leave blank to use the default model"
                  />

                  <TextField
                    label="Base URL"
                    value={llmConfig.llmBaseUrl}
                    onChange={(e) => setLlmConfig({ ...llmConfig, llmBaseUrl: (e.target as HTMLInputElement).value })}
                    placeholder={
                      llmConfig.llmProvider === 'openai' ? 'https://api.openai.com/v1' :
                      llmConfig.llmProvider === 'anthropic' ? 'https://api.anthropic.com' :
                      'http://localhost:11434'
                    }
                    helperText="Leave blank to use the default URL"
                  />

                  <TextField
                    label="Suggestion Model (for event AI)"
                    value={llmConfig.llmSuggestionModel}
                    onChange={(e) => setLlmConfig({ ...llmConfig, llmSuggestionModel: (e.target as HTMLInputElement).value })}
                    placeholder={
                      llmConfig.llmProvider === 'openai' ? 'gpt-5.4-mini' :
                      llmConfig.llmProvider === 'anthropic' ? 'claude-sonnet-4-6' :
                      'llama3:70b'
                    }
                    helperText="Optional: use a more capable model for event enrichment and contact suggestions. Leave blank to use the model above."
                  />

                  <TextField
                    label="Custom Key Facts Prompt"
                    multiline
                    value={llmConfig.llmKeyFactsPrompt}
                    onChange={(e) => setLlmConfig({ ...llmConfig, llmKeyFactsPrompt: (e.target as HTMLTextAreaElement).value })}
                    placeholder="Leave blank to use the default prompt"
                    helperText="System prompt for contact key facts generation. Must instruct the LLM to return a JSON array of 3 strings."
                  />

                  <TextField
                    label="Custom Fun Facts Prompt"
                    multiline
                    value={llmConfig.llmFunFactsPrompt}
                    onChange={(e) => setLlmConfig({ ...llmConfig, llmFunFactsPrompt: (e.target as HTMLTextAreaElement).value })}
                    placeholder="Leave blank to use the default prompt"
                    helperText="System prompt for network fun facts generation. Must instruct the LLM to return a JSON array of strings."
                  />
                </>
              )}

              <Button
                variant="tonal"
                onClick={() => updateLlmSettingsMutation.mutate()}
                disabled={updateLlmSettingsMutation.isPending}
              >
                {updateLlmSettingsMutation.isPending ? 'Saving...' : 'Save AI Settings'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Backups (original) */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseIcon size={20} />
              Backups
            </CardTitle>
            <CardDescription>
              Manage database backups (automatic daily backups at 3 AM)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex gap-2">
                <Button variant="tonal" onClick={() => createBackupMutation.mutate()}>
                  <PlusIcon size={16} />
                  Create Backup
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => backupFileInputRef.current?.click()}
                  disabled={uploadBackupMutation.isPending}
                >
                  <UploadIcon size={16} />
                  {uploadBackupMutation.isPending ? 'Uploading...' : 'Upload Backup'}
                </Button>
                <input
                  ref={backupFileInputRef}
                  type="file"
                  accept=".tar.gz,.gz"
                  onChange={handleBackupFileChange}
                  className="hidden"
                />
              </div>

              {backups && backups.length > 0 ? (
                <div className="space-y-2 pt-3 mt-2 border-t border-outline-variant/50">
                  {backups.map((backup) => (
                    <div
                      key={backup.filename}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[var(--radius-md)] bg-surface-container"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-on-surface truncate">
                          {backup.filename}
                        </p>
                        <p className="text-xs text-on-surface-variant">
                          {formatDate(backup.created_at)} -- {formatFileSize(backup.size_bytes)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => backupApi.download(backup.id, backup.filename)}
                          className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-on-surface/8 text-on-surface-variant transition-colors cursor-pointer"
                          title="Download"
                        >
                          <DownloadIcon size={16} />
                        </button>
                        <button
                          onClick={() => setRestoreTarget({ id: backup.id, name: backup.filename })}
                          className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-primary/8 text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                          title="Restore"
                        >
                          <RestoreIcon size={16} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget({ type: 'backup', id: backup.id.toString(), name: backup.filename })}
                          className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-error/8 text-on-surface-variant hover:text-error transition-colors cursor-pointer"
                          title="Delete backup"
                        >
                          <DeleteIcon size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-on-surface-variant py-2">No backups available</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recycle Bin */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrashIcon size={20} />
              Recycle Bin
            </CardTitle>
            <CardDescription>
              View and restore deleted contacts (auto-deleted after 90 days)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="tonal" onClick={() => navigate('/recycle-bin')}>
              Open Recycle Bin
            </Button>
          </CardContent>
        </Card>

        {/* Tags Management */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TagIcon size={20} />
              Manage Tags
            </CardTitle>
            <CardDescription>
              Delete tags that you no longer need
            </CardDescription>
          </CardHeader>
          <CardContent>
            {tags && tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <Chip
                    key={tag.id}
                    label={tag.name}
                    variant="tonal"
                    onRemove={() => setDeleteTarget({ type: 'tag', id: tag.id.toString(), name: tag.name })}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<TagIcon />}
                title="No tags"
                description="Tags will appear here when you add them to contacts"
                className="py-8"
              />
            )}
          </CardContent>
        </Card>

        {/* Personal Attributes Management */}
        <Card variant="outlined">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TagIcon size={20} />
              Manage Personal Attributes
            </CardTitle>
            <CardDescription>
              Delete personal attributes that you no longer need
            </CardDescription>
          </CardHeader>
          <CardContent>
            {attributes && attributes.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {attributes.map((attr) => (
                  <Chip
                    key={attr.id}
                    label={attr.name}
                    variant="outlined"
                    onRemove={() => setDeleteTarget({ type: 'attribute', id: attr.id.toString(), name: attr.name })}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<TagIcon />}
                title="No personal attributes"
                description="Attributes will appear here when you add them to contacts"
                className="py-8"
              />
            )}
          </CardContent>
        </Card>
      </main>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Delete {deleteTarget?.type}?</DialogTitle>
        <DialogContent>
          {deleteTarget?.type === 'passkey' && (
            <>Are you sure you want to delete {deleteTarget.name}? You may lose access to your account if you delete all passkeys.</>
          )}
          {deleteTarget?.type === 'backup' && (
            <>Are you sure you want to delete the backup "{deleteTarget.name}"?</>
          )}
          {deleteTarget?.type === 'tag' && (
            <>Are you sure you want to delete the tag "{deleteTarget.name}"? This will remove it from all contacts.</>
          )}
          {deleteTarget?.type === 'attribute' && (
            <>Are you sure you want to delete the attribute "{deleteTarget.name}"? This will remove it from all contacts.</>
          )}
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="destructive" onClick={handleDeleteConfirm}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* Restore Confirmation Dialog */}
      <Dialog open={!!restoreTarget} onClose={() => setRestoreTarget(null)}>
        <DialogTitle>Restore backup?</DialogTitle>
        <DialogContent>
          This will replace all current data with the backup "{restoreTarget?.name}". A backup of the current state will be created automatically before restoring. The page will reload after the restore completes.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setRestoreTarget(null)}>Cancel</Button>
          <Button
            variant="filled"
            onClick={() => restoreTarget && restoreBackupMutation.mutate(restoreTarget.id)}
            disabled={restoreBackupMutation.isPending}
          >
            {restoreBackupMutation.isPending ? 'Restoring...' : 'Restore'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Regenerate Recovery Phrase Confirmation */}
      <Dialog open={confirmRegenerate} onClose={() => setConfirmRegenerate(false)}>
        <DialogTitle>Regenerate recovery phrase?</DialogTitle>
        <DialogContent>
          This will invalidate your current recovery phrase and generate a new one. Make sure to save the new phrase in a safe place.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setConfirmRegenerate(false)}>Cancel</Button>
          <Button
            variant="filled"
            onClick={() => {
              setConfirmRegenerate(false);
              regenerateRecoveryMutation.mutate();
            }}
            disabled={regenerateRecoveryMutation.isPending}
          >
            {regenerateRecoveryMutation.isPending ? 'Regenerating...' : 'Regenerate'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* New Recovery Phrase Display Dialog */}
      <Dialog open={showRecoveryDialog} onClose={() => setShowRecoveryDialog(false)}>
        <DialogTitle>New Recovery Phrase</DialogTitle>
        <DialogContent>
          <p className="text-sm text-on-surface-variant mb-3">
            Write down this recovery phrase and store it somewhere safe. You will not be able to see it again.
          </p>
          <div className="bg-surface-container rounded-[var(--radius-md)] p-4 font-mono text-base text-on-surface text-center tracking-wide select-all">
            {recoveryPhrase}
          </div>
          <div className="flex justify-center mt-3">
            <Button
              variant="tonal"
              size="sm"
              onClick={() => {
                if (recoveryPhrase) {
                  navigator.clipboard.writeText(recoveryPhrase);
                  showSnackbar({ message: 'Copied to clipboard', type: 'success' });
                }
              }}
            >
              Copy to Clipboard
            </Button>
          </div>
        </DialogContent>
        <DialogActions>
          <Button variant="filled" onClick={() => setShowRecoveryDialog(false)}>
            I have saved this
          </Button>
        </DialogActions>
      </Dialog>

      <WhereMyMvpsTokenDialog
        open={whereMyMvpsDialogOpen}
        message={whereMyMvpsStatus?.message}
        onClose={() => setWhereMyMvpsDialogOpen(false)}
      />
    </Layout>
  );
}
