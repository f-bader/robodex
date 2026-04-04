import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { recycleBinApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import Avatar from '@/components/ui/Avatar';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@/components/ui/Dialog';
import { showSnackbar } from '@/components/ui/Snackbar';
import EmptyState from '@/components/ui/EmptyState';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import { TrashIcon, RestoreIcon, DeleteIcon } from '@/components/ui/icons';

export default function RecycleBinPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteDialog, setDeleteDialog] = useState<{ id: string; name: string } | null>(null);

  const { data: deletedContacts, isLoading } = useQuery({
    queryKey: ['recycle-bin'],
    queryFn: () => recycleBinApi.getAll(),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => recycleBinApi.restore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recycle-bin'] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      showSnackbar({ message: 'Contact restored', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to restore contact', type: 'error' });
    },
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: (id: string) => recycleBinApi.permanentDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recycle-bin'] });
      showSnackbar({ message: 'Contact permanently deleted', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to delete contact', type: 'error' });
    },
  });

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Layout>
      <AppBar
        title="Recycle Bin"
        showBack
        onBack={() => navigate('/settings')}
      />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
        <p className="text-sm text-on-surface-variant mb-6">
          Deleted contacts are kept for 90 days before being permanently deleted.
        </p>

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        )}

        {/* Empty State */}
        {!isLoading && (!deletedContacts || deletedContacts.length === 0) && (
          <EmptyState
            icon={<TrashIcon />}
            title="Recycle bin is empty"
            description="Deleted contacts will appear here for 90 days"
          />
        )}

        {/* Deleted Contacts List */}
        {!isLoading && deletedContacts && deletedContacts.length > 0 && (
          <div className="space-y-3">
            {deletedContacts.map((contact) => (
              <Card key={contact.id} variant="filled">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <Avatar
                      firstname={contact.firstname}
                      lastname={contact.lastname}
                      photoPath={contact.photo_path}
                      size="md"
                    />

                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-on-surface">
                        {contact.firstname} {contact.lastname}
                      </h3>
                      {contact.company && (
                        <p className="text-sm text-on-surface-variant">{contact.company}</p>
                      )}
                      <p className="text-xs text-on-surface-variant mt-1">
                        Deleted {formatDate(contact.deleted_at!)}
                        {' -- '}
                        {contact.days_until_deletion > 0 ? (
                          <span>Permanently deletes in {contact.days_until_deletion} days</span>
                        ) : (
                          <span className="text-error">Will be deleted soon</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button
                        variant="tonal"
                        size="sm"
                        onClick={() => restoreMutation.mutate(contact.id.toString())}
                      >
                        <RestoreIcon size={16} />
                        Restore
                      </Button>
                      <button
                        onClick={() => setDeleteDialog({ id: contact.id.toString(), name: `${contact.firstname} ${contact.lastname || ''}`.trim() })}
                        className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-error/8 text-on-surface-variant hover:text-error transition-colors cursor-pointer"
                        title="Delete forever"
                      >
                        <DeleteIcon size={16} />
                      </button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Permanent Delete Confirmation Dialog */}
      <Dialog open={!!deleteDialog} onClose={() => setDeleteDialog(null)}>
        <DialogTitle>Permanently Delete</DialogTitle>
        <DialogContent>
          Are you sure you want to permanently delete {deleteDialog?.name}? This action cannot be undone.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteDialog(null)}>Cancel</Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (deleteDialog) {
                permanentDeleteMutation.mutate(deleteDialog.id);
                setDeleteDialog(null);
              }
            }}
          >
            Delete Forever
          </Button>
        </DialogActions>
      </Dialog>
    </Layout>
  );
}
