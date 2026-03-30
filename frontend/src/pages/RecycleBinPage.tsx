import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { recycleBinApi } from '@/lib/api';
import { getPhotoUrl } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function RecycleBinPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: deletedContacts, isLoading } = useQuery({
    queryKey: ['recycle-bin'],
    queryFn: () => recycleBinApi.getAll(),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => recycleBinApi.restore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recycle-bin'] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
    },
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: (id: string) => recycleBinApi.permanentDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recycle-bin'] });
    },
  });

  const getInitials = (firstname: string, lastname?: string) => {
    if (lastname) {
      return `${firstname[0]}${lastname[0]}`.toUpperCase();
    }
    return firstname.slice(0, 2).toUpperCase();
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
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
              <h1 className="text-xl font-bold text-gray-900">Recycle Bin</h1>
            </div>
            <Button variant="outline" onClick={() => navigate('/settings')}>
              Back to Settings
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <p className="text-sm text-muted-foreground">
            Deleted contacts are kept for 90 days before being permanently deleted.
          </p>
        </div>

        {isLoading && (
          <div className="text-center py-12 text-muted-foreground">
            Loading recycle bin...
          </div>
        )}

        {!isLoading && (!deletedContacts || deletedContacts.length === 0) && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">🗑️</div>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Recycle bin is empty
            </h2>
            <p className="text-muted-foreground">
              Deleted contacts will appear here for 90 days
            </p>
          </div>
        )}

        {!isLoading && deletedContacts && deletedContacts.length > 0 && (
          <div className="grid grid-cols-1 gap-4">
            {deletedContacts.map((contact) => (
              <Card key={contact.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Avatar */}
                      {contact.photo_path && getPhotoUrl(contact.photo_path) ? (
                        <img
                          src={getPhotoUrl(contact.photo_path)!}
                          alt={contact.firstname}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-300 text-gray-600 flex items-center justify-center font-medium">
                          {getInitials(contact.firstname, contact.lastname)}
                        </div>
                      )}

                      {/* Info */}
                      <div>
                        <h3 className="font-semibold text-lg">
                          {contact.firstname} {contact.lastname}
                        </h3>
                        {contact.company && (
                          <p className="text-sm text-muted-foreground">{contact.company}</p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          Deleted: {formatDate(contact.deleted_at!)} •{' '}
                          {contact.days_until_deletion > 0 ? (
                            <span>
                              Permanently deletes in {contact.days_until_deletion} days
                            </span>
                          ) : (
                            <span className="text-red-600">Will be deleted soon</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => restoreMutation.mutate(contact.id.toString())}
                      >
                        Restore
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          if (
                            confirm(
                              'Are you sure you want to permanently delete this contact? This action cannot be undone.'
                            )
                          ) {
                            permanentDeleteMutation.mutate(contact.id.toString());
                          }
                        }}
                      >
                        Delete Forever
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
