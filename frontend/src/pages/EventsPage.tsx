import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { eventApi } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function EventsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const navigate = useNavigate();

  const { data: events, isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => eventApi.getAll(),
  });

  const filteredEvents = events?.filter((event) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      event.name.toLowerCase().includes(query) ||
      (event.location?.toLowerCase().includes(query) ?? false) ||
      (event.city?.toLowerCase().includes(query) ?? false) ||
      (event.country?.toLowerCase().includes(query) ?? false)
    );
  });

  const formatDate = (date?: string) => {
    if (!date) return 'No date';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getLocationLine = (event: { location?: string; city?: string; country?: string }) => {
    const parts = [event.location, event.city, event.country].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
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
              <span className="text-gray-400">&rarr;</span>
              <h1 className="text-2xl font-bold text-gray-900">Events</h1>
            </div>
            <div className="flex items-center gap-4">
              <Button variant="outline" onClick={() => navigate('/contacts')}>
                All Contacts
              </Button>
              <Button variant="outline" onClick={() => navigate('/settings')}>
                Settings
              </Button>
              <Button onClick={() => navigate('/events/new')}>
                Add Event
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
              placeholder="Search events..."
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

        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12 text-muted-foreground">
            Loading events...
          </div>
        )}

        {/* Empty State */}
        {!isLoading && (!filteredEvents || filteredEvents.length === 0) && (
          <div className="text-center py-12">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              {searchQuery ? 'No events found' : 'No events yet'}
            </h2>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? 'Try adjusting your search query'
                : 'Get started by adding your first event'}
            </p>
            {!searchQuery && (
              <Button onClick={() => navigate('/events/new')}>
                Add Your First Event
              </Button>
            )}
          </div>
        )}

        {/* Grid View */}
        {!isLoading && filteredEvents && filteredEvents.length > 0 && viewMode === 'grid' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredEvents.map((event) => (
              <Card
                key={event.id}
                className="cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => navigate(`/events/${event.id}`)}
              >
                <CardContent className="p-6">
                  <div className="flex flex-col">
                    <h3 className="font-semibold text-lg mb-1 truncate">{event.name}</h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      {formatDate(event.event_date)}
                    </p>
                    {getLocationLine(event) && (
                      <p className="text-sm text-muted-foreground mb-3 truncate">
                        {getLocationLine(event)}
                      </p>
                    )}
                    <span className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full self-start">
                      {event.contacts && event.contacts.length > 0
                        ? `${event.contacts.length} contact${event.contacts.length !== 1 ? 's' : ''}`
                        : 'No contacts'}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* List View */}
        {!isLoading && filteredEvents && filteredEvents.length > 0 && viewMode === 'list' && (
          <div className="bg-white rounded-lg shadow-sm border divide-y">
            {filteredEvents.map((event) => (
              <button
                key={event.id}
                onClick={() => navigate(`/events/${event.id}`)}
                className="w-full p-4 hover:bg-gray-50 transition-colors flex items-center gap-4 text-left"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold text-lg truncate">{event.name}</h3>
                    <span className="text-gray-400">•</span>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(event.event_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    {getLocationLine(event) && (
                      <span className="truncate">{getLocationLine(event)}</span>
                    )}
                  </div>
                </div>
                <span className="inline-block px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full flex-shrink-0">
                  {event.contacts && event.contacts.length > 0
                    ? `${event.contacts.length} contact${event.contacts.length !== 1 ? 's' : ''}`
                    : 'No contacts'}
                </span>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
