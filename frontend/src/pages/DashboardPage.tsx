import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { dashboardApi, contactApi } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function DashboardPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.get(),
  });

  const { data: searchResults, isLoading: searchLoading } = useQuery({
    queryKey: ['search', searchQuery],
    queryFn: () => contactApi.search(searchQuery),
    enabled: searchQuery.length > 0,
  });

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getInitials = (firstname: string, lastname?: string) => {
    if (lastname) {
      return `${firstname[0]}${lastname[0]}`.toUpperCase();
    }
    return firstname.slice(0, 2).toUpperCase();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900">Robodex</h1>
            <div className="flex items-center gap-4">
              <Button variant="outline" onClick={() => navigate('/contacts')}>
                All Contacts
              </Button>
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
        {/* Search Bar */}
        <div className="mb-8">
          <Input
            type="search"
            placeholder="Search contacts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-2xl mx-auto text-lg h-12"
          />
          
          {/* Search Results */}
          {searchQuery && (
            <div className="mt-4 bg-white rounded-lg shadow-sm border max-w-2xl mx-auto">
              {searchLoading ? (
                <div className="p-4 text-center text-muted-foreground">Searching...</div>
              ) : searchResults && searchResults.results.length > 0 ? (
                <div className="divide-y">
                  {searchResults.results.map((contact) => (
                    <button
                      key={contact.id}
                      onClick={() => navigate(`/contacts/${contact.id}`)}
                      className="w-full p-4 text-left hover:bg-gray-50 transition-colors flex items-center gap-3"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-medium">
                        {getInitials(contact.firstname, contact.lastname)}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">
                          {contact.firstname} {contact.lastname}
                        </div>
                        {contact.company && (
                          <div className="text-sm text-muted-foreground">{contact.company}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-muted-foreground">No results found</div>
              )}
            </div>
          )}
        </div>

        {dashboardLoading ? (
          <div className="text-center py-12">Loading dashboard...</div>
        ) : dashboard ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Statistics */}
            <Card>
              <CardHeader>
                <CardTitle>Statistics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Contacts</span>
                  <span className="font-semibold">{dashboard.statistics.totalContacts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Tags</span>
                  <span className="font-semibold">{dashboard.statistics.totalTags}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Events</span>
                  <span className="font-semibold">{dashboard.statistics.totalEvents}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Notes</span>
                  <span className="font-semibold">{dashboard.statistics.totalNotes}</span>
                </div>
              </CardContent>
            </Card>

            {/* Reconnect Reminders */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Time to Reconnect</CardTitle>
                <CardDescription>
                  Contacts you should reach out to based on your contact frequency
                </CardDescription>
              </CardHeader>
              <CardContent>
                {dashboard.reconnectReminders.length > 0 ? (
                  <div className="space-y-3">
                    {dashboard.reconnectReminders.map((contact) => (
                      <button
                        key={contact.id}
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="w-full p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors flex items-center gap-3"
                      >
                        <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-medium">
                          {getInitials(contact.firstname, contact.lastname)}
                        </div>
                        <div className="flex-1 text-left">
                          <div className="font-medium">
                            {contact.firstname} {contact.lastname}
                          </div>
                          {contact.last_contact && (
                            <div className="text-sm text-muted-foreground">
                              Last contact: {formatDate(contact.last_contact)}
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-4">
                    You're all caught up!
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Upcoming Birthdays */}
            {dashboard.upcomingBirthdays.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Upcoming Birthdays</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {dashboard.upcomingBirthdays.map((contact) => (
                      <button
                        key={contact.id}
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="w-full p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors text-left"
                      >
                        <div className="font-medium">
                          {contact.firstname} {contact.lastname}
                        </div>
                        {contact.birthday && (
                          <div className="text-sm text-muted-foreground">
                            {formatDate(contact.birthday)}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Recent Contacts */}
            {dashboard.recentContacts.length > 0 && (
              <Card className={dashboard.upcomingBirthdays.length > 0 ? 'md:col-span-2' : ''}>
                <CardHeader>
                  <CardTitle>Recently Added</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {dashboard.recentContacts.map((contact) => (
                      <button
                        key={contact.id}
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="w-full p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors flex items-center gap-3"
                      >
                        <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-medium">
                          {getInitials(contact.firstname, contact.lastname)}
                        </div>
                        <div className="flex-1 text-left">
                          <div className="font-medium">
                            {contact.firstname} {contact.lastname}
                          </div>
                          {contact.company && (
                            <div className="text-sm text-muted-foreground">{contact.company}</div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
