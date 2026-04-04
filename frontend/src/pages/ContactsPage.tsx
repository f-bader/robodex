import { useState, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { contactApi } from '@/lib/api';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import Avatar from '@/components/ui/Avatar';
import { Card } from '@/components/ui/card';
import FAB from '@/components/ui/FAB';
import EmptyState from '@/components/ui/EmptyState';
import IconButton from '@/components/ui/IconButton';
import TagCloud from '@/components/TagCloud';
import { PlusIcon, GridIcon, ListIcon, PeopleIcon, CloseIcon, UploadIcon } from '@/components/ui/icons';

export default function ContactsPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const navigate = useNavigate();

  const { data: contacts, isLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => contactApi.getAll(),
  });

  const { data: searchResults } = useQuery({
    queryKey: ['search', searchQuery],
    queryFn: () => contactApi.search(searchQuery),
    enabled: searchQuery.length > 0,
  });

  const handleToggleTag = useCallback((tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  }, []);

  const baseContacts = searchQuery ? searchResults?.results : contacts;

  const displayContacts = useMemo(() => {
    if (!baseContacts) return baseContacts;
    if (selectedTagIds.length === 0) return baseContacts;
    return baseContacts.filter((contact) => {
      const contactTagIds = contact.tags?.map((tag) => tag.id) ?? [];
      return selectedTagIds.every((tagId) => contactTagIds.includes(tagId));
    });
  }, [baseContacts, selectedTagIds]);

  const formatDate = (date?: string | null) => {
    if (!date) return null;
    return new Date(date).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <Layout>
      <AppBar
        title="Contacts"
        showSearch
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        actions={
          <div className="flex items-center gap-1">
            <IconButton
              variant="standard"
              size="sm"
              onClick={() => navigate('/contacts/import')}
              title="Import contacts"
            >
              <UploadIcon />
            </IconButton>
            <IconButton
              variant={viewMode === 'grid' ? 'tonal' : 'standard'}
              size="sm"
              onClick={() => setViewMode('grid')}
              title="Grid view"
            >
              <GridIcon />
            </IconButton>
            <IconButton
              variant={viewMode === 'list' ? 'tonal' : 'standard'}
              size="sm"
              onClick={() => setViewMode('list')}
              title="List view"
            >
              <ListIcon />
            </IconButton>
          </div>
        }
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Tag Cloud */}
        {contacts && contacts.length > 0 && (
          <div className="flex items-start gap-3 mb-4">
            <TagCloud
              contacts={contacts}
              selectedTagIds={selectedTagIds}
              onToggleTag={handleToggleTag}
            />
            {selectedTagIds.length > 0 && (
              <button
                onClick={() => setSelectedTagIds([])}
                className="flex items-center gap-1 mt-1 text-sm text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer flex-shrink-0"
              >
                <CloseIcon size={14} />
                Clear
              </button>
            )}
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Empty */}
        {!isLoading && (!displayContacts || displayContacts.length === 0) && (
          <EmptyState
            icon={<PeopleIcon />}
            title={searchQuery ? 'No contacts found' : 'No contacts yet'}
            description={searchQuery ? 'Try adjusting your search query' : 'Get started by adding your first contact'}
          />
        )}

        {/* Grid View */}
        {!isLoading && displayContacts && displayContacts.length > 0 && viewMode === 'grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {displayContacts.map((contact) => (
              <Card
                key={contact.id}
                variant="filled"
                elevation={0}
                className="cursor-pointer hover:shadow-[var(--shadow-elevation-2)] transition-all duration-200 group"
                onClick={() => navigate(`/contacts/${contact.id}`)}
              >
                <div className="p-4 flex flex-col items-center text-center">
                  <Avatar
                    firstname={contact.firstname}
                    lastname={contact.lastname}
                    photoPath={contact.photo_path}
                    size="xl"
                    className="mb-3 group-hover:scale-105 transition-transform duration-200"
                  />
                  <h3 className="font-medium text-on-surface text-sm leading-tight">
                    {contact.firstname} {contact.lastname}
                  </h3>
                  {contact.title && (
                    <p className="text-[11px] text-on-surface-variant mt-0.5 truncate max-w-full">
                      {contact.title}
                    </p>
                  )}
                  {contact.company && (
                    <p className="text-xs text-on-surface-variant mt-0.5 truncate max-w-full">
                      {contact.company}
                    </p>
                  )}
                  {contact.tags && contact.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 justify-center mt-2">
                      {contact.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag.id}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container"
                        >
                          {tag.name}
                        </span>
                      ))}
                      {contact.tags.length > 3 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">
                          +{contact.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                  {contact.last_contact && (
                    <p className="text-[10px] text-on-surface-variant mt-2">
                      Last: {formatDate(contact.last_contact)}
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* List View */}
        {!isLoading && displayContacts && displayContacts.length > 0 && viewMode === 'list' && (
          <Card variant="filled" elevation={0} className="divide-y divide-outline-variant/50 overflow-hidden">
            {displayContacts.map((contact) => (
              <button
                key={contact.id}
                onClick={() => navigate(`/contacts/${contact.id}`)}
                className="w-full p-3 sm:p-4 hover:bg-on-surface/4 transition-colors flex items-center gap-3 text-left cursor-pointer"
              >
                <Avatar
                  firstname={contact.firstname}
                  lastname={contact.lastname}
                  photoPath={contact.photo_path}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-sm text-on-surface truncate">
                      {contact.firstname} {contact.lastname}
                    </h3>
                    {contact.company && (
                      <span className="text-xs text-on-surface-variant truncate hidden sm:inline">
                        {contact.company}
                      </span>
                    )}
                  </div>
                  {contact.title && (
                    <p className="text-xs text-on-surface-variant truncate">
                      {contact.title}
                    </p>
                  )}
                  {contact.email && (
                    <p className="text-xs text-on-surface-variant truncate">
                      {contact.email}
                    </p>
                  )}
                </div>
                <div className="hidden sm:flex gap-1 flex-shrink-0">
                  {contact.tags?.slice(0, 3).map((tag) => (
                    <span
                      key={tag.id}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container"
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
                {contact.last_contact && (
                  <span className="text-xs text-on-surface-variant flex-shrink-0 hidden md:block">
                    {formatDate(contact.last_contact)}
                  </span>
                )}
              </button>
            ))}
          </Card>
        )}
      </main>

      {/* FAB */}
      <FAB
        icon={<PlusIcon />}
        label="Contact"
        onClick={() => navigate('/contacts/new')}
        className="fixed right-4 bottom-20 lg:bottom-6 z-20"
      />
    </Layout>
  );
}
