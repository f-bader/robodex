import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '@/lib/api';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/button';
import TextField from '@/components/ui/TextField';
import { showSnackbar } from '@/components/ui/Snackbar';

interface WhereMyMvpsTokenDialogProps {
  open: boolean;
  message?: string;
  readOnly?: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export default function WhereMyMvpsTokenDialog({
  open,
  message,
  readOnly = false,
  onClose,
  onSaved,
}: WhereMyMvpsTokenDialogProps) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState('');

  const saveMutation = useMutation({
    mutationFn: () => settingsApi.updateWhereMyMvpsToken({ token }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['wheremymvps-status'] });
      showSnackbar({ message: 'WhereMyMVPs token saved', type: 'success' });
      setToken('');
      onSaved?.();
      onClose();
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { error?: string } } };
      showSnackbar({
        message: axiosError.response?.data?.error || 'Failed to save WhereMyMVPs token',
        type: 'error',
      });
    },
  });

  const handleClose = () => {
    if (saveMutation.isPending) return;
    setToken('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} className="max-w-md">
      <DialogTitle>{readOnly ? 'WhereMyMVPs Unavailable' : 'Enter WhereMyMVPs Token'}</DialogTitle>
      <DialogContent className="space-y-4">
        <p className="text-sm text-on-surface-variant">
          {message || 'Enter a valid token to enable conference import and enrichment.'}
        </p>
        {!readOnly && (
          <TextField
            label="API Token"
            type="password"
            value={token}
            onChange={(e) => setToken((e.target as HTMLInputElement).value)}
            placeholder="ctpat_username_..."
            autoFocus
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={handleClose} disabled={saveMutation.isPending}>
          {readOnly ? 'Close' : 'Cancel'}
        </Button>
        {!readOnly && (
          <Button
            variant="filled"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || !token.trim()}
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Token'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
