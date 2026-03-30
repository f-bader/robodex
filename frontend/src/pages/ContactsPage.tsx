import { useState, useMemo, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { contactApi } from '@/lib/api';
import { getPhotoUrl } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import TagCloud from '@/components/TagCloud';

export default function ContactsPage() {
  const [searchQuery, setSearchQuery] = useState('');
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
    return baseContacts.filter((contact) =>
      contact.tags?.some((tag) => selectedTagIds.includes(tag.id)),
    );
  }, [baseContacts, selectedTagIds]);

  const getInitials = (firstname: string, lastname?: string) => {
    if (lastname) {
      return `${firstname[0]}${lastname[0]}`.toUpperCase();
    }
    return firstname.slice(0, 2).toUpperCase();
  };

  const formatDate = (date?: string) => {
    if (!date) return null;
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
                className="text-2xl font-bold text-gray-900 hover:text-primary"
              >
                Robodex
              </button>
              <span className="text-gray-400">→</span>
              <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
            </div>
            <div className="flex items-center gap-4">
              <Button variant="outline" onClick={() => navigate('/events')}>
                Events
              </Button>
              <Button variant="outline" onClick={() => navigate('/settings')}>
                Settings
              </Button>
              <Button onClick={() => navigate('/contacts/new')}>
                Add Contact
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search and View Controls */}
        <div className="mb-6 flex items-center gap-4">
          <div className="flex-1">
            <Input
              type="search"
              placeholder="Search contacts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('grid')}
            >
              Grid
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('list')}
            >
              List
            </Button>
          </div>
        </div>

        {/* Tag Cloud */}
        {contacts && contacts.length > 0 && (
          <div className="flex items-start gap-3">
            <TagCloud
              contacts={contacts}
              selectedTagIds={selectedTagIds}
              onToggleTag={handleToggleTag}
            />
            {selectedTagIds.length > 0 && (
              <button
                onClick={() => setSelectedTagIds([])}
                className="mt-1 text-sm text-gray-500 hover:text-gray-700 whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12 text-muted-foreground">
            Loading contacts...
          </div>
        )}

        {/* Empty State */}
        {!isLoading && (!displayContacts || displayContacts.length === 0) && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">📇</div>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              {searchQuery ? 'No contacts found' : 'No contacts yet'}
            </h2>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? 'Try adjusting your search query'
                : 'Get started by adding your first contact'}
            </p>
            {!searchQuery && (
              <Button onClick={() => navigate('/contacts/new')}>
                Add Your First Contact
              </Button>
            )}
          </div>
        )}

        {/* Grid View */}
        {!isLoading && displayContacts && displayContacts.length > 0 && viewMode === 'grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {displayContacts.map((contact) => (
              <Card
                key={contact.id}
                className="cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => navigate(`/contacts/${contact.id}`)}
              >
                <CardContent className="p-6">
                  <div className="flex flex-col items-center text-center">
                    {/* Avatar */}
                    {contact.photo_path && getPhotoUrl(contact.photo_path) ? (
                      <img
                        src={getPhotoUrl(contact.photo_path)!}
                        alt={contact.firstname}
                        className="w-20 h-20 rounded-full object-cover mb-4"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-medium mb-4">
                        {getInitials(contact.firstname, contact.lastname)}
                      </div>
                    )}

                    {/* Name */}
                    <h3 className="font-semibold text-lg mb-1">
                      {contact.firstname} {contact.lastname}
                    </h3>

                    {/* Company */}
                    {contact.company && (
                      <p className="text-sm text-muted-foreground mb-3">
                        {contact.company}
                      </p>
                    )}

                    {/* Tags */}
                    {contact.tags && contact.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 justify-center mb-3">
                        {contact.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag.id}
                            className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full"
                          >
                            {tag.name}
                          </span>
                        ))}
                        {contact.tags.length > 3 && (
                          <span className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full">
                            +{contact.tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Last Contact */}
                    {contact.last_contact && (
                      <p className="text-xs text-muted-foreground">
                        Last contact: {formatDate(contact.last_contact)}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* List View */}
        {!isLoading && displayContacts && displayContacts.length > 0 && viewMode === 'list' && (
          <div className="bg-white rounded-lg shadow-sm border divide-y">
            {displayContacts.map((contact) => (
              <button
                key={contact.id}
                onClick={() => navigate(`/contacts/${contact.id}`)}
                className="w-full p-4 hover:bg-gray-50 transition-colors flex items-center gap-4 text-left"
              >
                {/* Avatar */}
                {contact.photo_path && getPhotoUrl(contact.photo_path) ? (
                  <img
                    src={getPhotoUrl(contact.photo_path)!}
                    alt={contact.firstname}
                    className="w-12 h-12 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-medium flex-shrink-0">
                    {getInitials(contact.firstname, contact.lastname)}
                  </div>
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold text-lg truncate">
                      {contact.firstname} {contact.lastname}
                    </h3>
                    {contact.company && (
                      <>
                        <span className="text-gray-400">•</span>
                        <p className="text-sm text-muted-foreground truncate">
                          {contact.company}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    {contact.email && (
                      <span className="truncate">{contact.email}</span>
                    )}
                    {contact.last_contact && (
                      <>
                        <span className="text-gray-400">•</span>
                        <span>Last contact: {formatDate(contact.last_contact)}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Tags */}
                {contact.tags && contact.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 justify-end">
                    {contact.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag.id}
                        className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full"
                      >
                        {tag.name}
                      </span>
                    ))}
                    {contact.tags.length > 5 && (
                      <span className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full">
                        +{contact.tags.length - 5}
                      </span>
                    )}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
