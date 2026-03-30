import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authApi, settingsApi, backupApi, tagApi, attributeApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const queryClient = useQueryClient();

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
    },
  });

  const deletePasskeyMutation = useMutation({
    mutationFn: (id: string) => authApi.deletePasskey(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['passkeys'] });
    },
  });

  // Sessions
  const { data: sessions } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => authApi.getSessions(),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  const revokeOtherSessionsMutation = useMutation({
    mutationFn: () => authApi.revokeOtherSessions(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
  });

  // Settings
  const { data: existingSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const defaultEmailConfig = {
    smtpHost: existingSettings?.smtp_host || '',
    smtpPort: existingSettings?.smtp_port || 587,
    smtpUser: existingSettings?.smtp_user || '',
    smtpPassword: existingSettings?.smtp_password || '',
    emailFrom: existingSettings?.smtp_from || '',
    emailEnabled: !!existingSettings?.email_notifications_enabled,
  };

  const [emailConfig, setEmailConfig] = useState(defaultEmailConfig);
  // Reset form when settings are first loaded from the server
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  if (existingSettings && !settingsLoaded) {
    setSettingsLoaded(true);
    setEmailConfig(defaultEmailConfig);
  }

  const updateSettingsMutation = useMutation({
    mutationFn: () => settingsApi.update(emailConfig),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      alert('Settings saved successfully');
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
    },
  });

  const deleteBackupMutation = useMutation({
    mutationFn: (id: number) => backupApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backups'] });
    },
  });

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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/')}
                className="text-xl font-bold text-gray-900 hover:text-primary"
              >
                Robodex
              </button>
              <span className="text-gray-400">→</span>
              <h1 className="text-xl font-bold text-gray-900">Settings</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => navigate('/contacts')}>
                All Contacts
              </Button>
              <Button variant="outline" onClick={() => navigate('/events')}>
                Events
              </Button>
              <Button variant="destructive" onClick={logout}>
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Passkeys */}
        <Card>
          <CardHeader>
            <CardTitle>Passkeys</CardTitle>
            <CardDescription>
              Manage your passkeys for secure authentication
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {passkeys && passkeys.length > 0 ? (
                <div className="space-y-2">
                  {passkeys.map((passkey) => (
                    <div
                      key={passkey.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{passkey.device_name || 'Unnamed Passkey'}</p>
                        <p className="text-sm text-muted-foreground">
                          Created: {formatDate(passkey.created_at)}
                        </p>
                        {passkey.last_used_at && (
                          <p className="text-sm text-muted-foreground">
                            Last used: {formatDate(passkey.last_used_at)}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          if (
                            confirm(
                              'Are you sure you want to delete this passkey? You may lose access to your account if you delete all passkeys.'
                            )
                          ) {
                            deletePasskeyMutation.mutate(passkey.id.toString());
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No passkeys registered</p>
              )}

              <div className="flex gap-2 pt-4 border-t">
                <Input
                  placeholder="Passkey name (optional)"
                  value={newPasskeyName}
                  onChange={(e) => setNewPasskeyName(e.target.value)}
                />
                <Button onClick={() => addPasskeyMutation.mutate(newPasskeyName)}>
                  Add Passkey
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active Sessions */}
        <Card>
          <CardHeader>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>
              Manage your active login sessions across devices
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {sessions && sessions.length > 0 ? (
                <>
                  <div className="space-y-2">
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <p className="font-medium">
                            {session.device_info || 'Unknown Device'}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Last activity: {formatDate(session.last_activity)}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Created: {formatDate(session.created_at)}
                          </p>
                        </div>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => revokeSessionMutation.mutate(session.id.toString())}
                        >
                          Revoke
                        </Button>
                      </div>
                    ))}
                  </div>
                  {sessions.length > 1 && (
                    <div className="pt-4 border-t">
                      <Button
                        variant="outline"
                        onClick={() => {
                          if (
                            confirm(
                              'Are you sure you want to revoke all other sessions? This will sign out all other devices.'
                            )
                          ) {
                            revokeOtherSessionsMutation.mutate();
                          }
                        }}
                      >
                        Revoke All Other Sessions
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">No active sessions</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Email Notifications */}
        <Card>
          <CardHeader>
            <CardTitle>Email Notifications</CardTitle>
            <CardDescription>
              Configure email notifications for reconnect reminders
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">SMTP Host</label>
                      <Input
                        value={emailConfig.smtpHost}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, smtpHost: e.target.value })
                        }
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">SMTP Port</label>
                      <Input
                        type="number"
                        value={emailConfig.smtpPort}
                        onChange={(e) =>
                          setEmailConfig({ ...emailConfig, smtpPort: parseInt(e.target.value) })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">SMTP Username</label>
                    <Input
                      value={emailConfig.smtpUser}
                      onChange={(e) =>
                        setEmailConfig({ ...emailConfig, smtpUser: e.target.value })
                      }
                      placeholder="your-email@gmail.com"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">SMTP Password</label>
                    <Input
                      type="password"
                      value={emailConfig.smtpPassword}
                      onChange={(e) =>
                        setEmailConfig({ ...emailConfig, smtpPassword: e.target.value })
                      }
                      placeholder="App password"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">From Email</label>
                    <Input
                      type="email"
                      value={emailConfig.emailFrom}
                      onChange={(e) =>
                        setEmailConfig({ ...emailConfig, emailFrom: e.target.value })
                      }
                      placeholder="noreply@yourdomain.com"
                    />
                  </div>
                </>
              )}

              <Button onClick={() => updateSettingsMutation.mutate()}>Save Settings</Button>
            </div>
          </CardContent>
        </Card>

        {/* Backups */}
        <Card>
          <CardHeader>
            <CardTitle>Backups</CardTitle>
            <CardDescription>
              Manage database backups (automatic daily backups at 3 AM)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Button onClick={() => createBackupMutation.mutate()}>
                Create Backup Now
              </Button>

              {backups && backups.length > 0 ? (
                <div className="space-y-2">
                  {backups.map((backup) => (
                    <div
                      key={backup.filename}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{backup.filename}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(backup.created_at)} • {formatFileSize(backup.size_bytes)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => backupApi.download(backup.id, backup.filename)}
                        >
                          Download
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            if (confirm('Are you sure you want to delete this backup?')) {
                              deleteBackupMutation.mutate(backup.id);
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No backups available</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recycle Bin */}
        <Card>
          <CardHeader>
            <CardTitle>Recycle Bin</CardTitle>
            <CardDescription>
              View and restore deleted contacts (auto-deleted after 90 days)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate('/recycle-bin')}>Open Recycle Bin</Button>
          </CardContent>
        </Card>

        {/* Tags Management */}
        <Card>
          <CardHeader>
            <CardTitle>Manage Tags</CardTitle>
            <CardDescription>
              Delete tags that you no longer need
            </CardDescription>
          </CardHeader>
          <CardContent>
            {tags && tags.length > 0 ? (
              <div className="space-y-2">
                {tags.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-block px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-full"
                      >
                        {tag.name}
                      </span>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        if (
                          confirm(
                            `Are you sure you want to delete the tag "${tag.name}"? This will remove it from all contacts.`
                          )
                        ) {
                          deleteTagMutation.mutate(tag.id.toString());
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No tags created yet</p>
            )}
          </CardContent>
        </Card>

        {/* Personal Attributes Management */}
        <Card>
          <CardHeader>
            <CardTitle>Manage Personal Attributes</CardTitle>
            <CardDescription>
              Delete personal attributes that you no longer need
            </CardDescription>
          </CardHeader>
          <CardContent>
            {attributes && attributes.length > 0 ? (
              <div className="space-y-2">
                {attributes.map((attr) => (
                  <div
                    key={attr.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-block px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-full"
                      >
                        {attr.name}
                      </span>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        if (
                          confirm(
                            `Are you sure you want to delete the attribute "${attr.name}"? This will remove it from all contacts.`
                          )
                        ) {
                          deleteAttributeMutation.mutate(attr.id.toString());
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No personal attributes created yet</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
