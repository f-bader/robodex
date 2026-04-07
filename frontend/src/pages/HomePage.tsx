import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { contactApi, dashboardApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import Layout from '@/components/Layout';
import Avatar from '@/components/ui/Avatar';
import Chip from '@/components/ui/Chip';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { SearchIcon, PlusIcon, PeopleIcon, EventIcon, RefreshIcon, CakeIcon, ClockIcon, TagIcon, NoteIcon, InsightsIcon, SettingsIcon, LogOutIcon, MoreVertIcon } from '@/components/ui/icons';
import type { ContactWithRelations } from '@robodex/shared';

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatBirthday(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function HomePage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: searchResults } = useQuery({
    queryKey: ['search', searchQuery],
    queryFn: () => contactApi.search(searchQuery),
    enabled: searchQuery.length >= 2,
  });

  const { data: dashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardApi.get(),
  });

  // Close search results on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectContact = (contact: ContactWithRelations) => {
    navigate(`/contacts/${contact.id}`);
    setSearchQuery('');
    setShowResults(false);
  };

  const stats = dashboard?.statistics;

  return (
    <Layout>
      <div className="min-h-[calc(100vh-64px)] flex flex-col">
        {/* Top-right account menu */}
        <div className="absolute top-3 right-4 z-10">
          <Menu
            trigger={
              <button className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-on-surface/8 transition-colors text-on-surface-variant cursor-pointer">
                <MoreVertIcon size={20} />
              </button>
            }
            align="right"
          >
            <MenuItem
              icon={<SettingsIcon size={18} />}
              onClick={() => navigate('/settings')}
            >
              Settings
            </MenuItem>
            <MenuItem
              icon={<LogOutIcon size={18} />}
              onClick={() => logout()}
              destructive
            >
              Sign out
            </MenuItem>
          </Menu>
        </div>

        {/* Hero section - Google-style centered search */}
        <div className="flex-shrink-0 flex flex-col items-center pt-12 sm:pt-20 lg:pt-28 pb-8 px-4">
          {/* Logo / Wordmark */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-primary mb-8 tracking-tight select-none flex items-center gap-3">
            <img src="/logo.svg" alt="" className="h-10 sm:h-12 lg:h-14 w-auto" />
            Robodex
          </h1>

          {/* Search bar */}
          <div ref={searchRef} className="relative w-full max-w-xl">
            <div className="relative">
              <SearchIcon
                className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant"
                size={20}
              />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowResults(true);
                }}
                onFocus={() => setShowResults(true)}
                placeholder="Search contacts..."
                className="w-full h-12 sm:h-14 pl-12 pr-4 rounded-full bg-surface-container-high text-base text-on-surface placeholder:text-on-surface-variant/60 shadow-[var(--shadow-elevation-2)] hover:shadow-[var(--shadow-elevation-3)] focus:shadow-[var(--shadow-elevation-3)] focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {/* Search results dropdown */}
            {showResults && searchQuery.length >= 2 && searchResults && (
              <div className="absolute top-full mt-2 w-full bg-surface-container rounded-[var(--radius-lg)] shadow-[var(--shadow-elevation-3)] overflow-hidden z-20 max-h-80 overflow-y-auto">
                {searchResults.results.length > 0 ? (
                  <ul className="py-2">
                    {searchResults.results.map((contact: ContactWithRelations) => (
                      <li key={contact.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectContact(contact)}
                          className="flex items-center gap-3 w-full px-4 py-3 hover:bg-on-surface/8 transition-colors text-left cursor-pointer"
                        >
                          <Avatar
                            firstname={contact.firstname}
                            lastname={contact.lastname}
                            photoPath={contact.photo_path}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-on-surface truncate">
                              {contact.firstname} {contact.lastname}
                            </div>
                            {contact.company && (
                              <div className="text-sm text-on-surface-variant truncate">
                                {contact.company}
                              </div>
                            )}
                          </div>
                          {contact.tags && contact.tags.length > 0 && (
                            <div className="hidden sm:flex gap-1 flex-shrink-0">
                              {contact.tags.slice(0, 2).map(tag => (
                                <span key={tag.id} className="text-xs px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container">
                                  {tag.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-4 py-8 text-center text-sm text-on-surface-variant">
                    No contacts found for "{searchQuery}"
                  </div>
                )}
                {searchResults.results.length > 0 && (
                  <div className="border-t border-outline-variant">
                    <button
                      onClick={() => {
                        navigate(`/contacts?q=${encodeURIComponent(searchQuery)}`);
                        setShowResults(false);
                      }}
                      className="w-full px-4 py-3 text-sm text-primary font-medium hover:bg-on-surface/8 transition-colors text-center cursor-pointer"
                    >
                      View all {searchResults.total} results
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick action chips */}
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            <Chip
              label="Add Contact"
              variant="outlined"
              onClick={() => navigate('/contacts/new')}
              icon={<PlusIcon size={16} />}
            />
            <Chip
              label="Add Event"
              variant="outlined"
              onClick={() => navigate('/events/new')}
              icon={<PlusIcon size={16} />}
            />
            <Chip
              label="All Contacts"
              variant="outlined"
              onClick={() => navigate('/contacts')}
              icon={<PeopleIcon size={16} />}
            />
              <Chip
                label="Events"
                variant="outlined"
                onClick={() => navigate('/events')}
                icon={<EventIcon size={16} />}
              />
              <Chip
                label="Insights"
                variant="outlined"
                onClick={() => navigate('/insights')}
                icon={<InsightsIcon size={16} />}
              />
          </div>
        </div>

        {/* Dashboard section below search */}
        <div className="flex-1 w-full max-w-5xl mx-auto px-4 pb-8">
          {/* Stats row */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[
                { label: 'Contacts', value: stats.totalContacts, icon: <PeopleIcon size={18} /> },
                { label: 'Tags', value: stats.totalTags, icon: <TagIcon size={18} /> },
                { label: 'Events', value: stats.totalEvents, icon: <EventIcon size={18} /> },
                { label: 'Notes', value: stats.totalNotes, icon: <NoteIcon size={18} /> },
              ].map(({ label, value, icon }) => (
                <div key={label} className="flex items-center gap-3 p-3 rounded-[var(--radius-md)] bg-surface-container-low">
                  <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center flex-shrink-0">
                    {icon}
                  </div>
                  <div>
                    <div className="text-xl font-semibold text-on-surface">{value}</div>
                    <div className="text-xs text-on-surface-variant">{label}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Reconnect reminders */}
            {dashboard?.reconnectReminders && dashboard.reconnectReminders.length > 0 && (
              <Card variant="outlined" elevation={0}>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <RefreshIcon size={18} className="text-tertiary" />
                    <CardTitle className="text-base">Time to Reconnect</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {dashboard.reconnectReminders.slice(0, 5).map((contact: ContactWithRelations) => (
                      <button
                        key={contact.id}
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="flex items-center gap-3 w-full p-2 rounded-[var(--radius-sm)] hover:bg-on-surface/4 transition-colors text-left cursor-pointer"
                      >
                        <Avatar
                          firstname={contact.firstname}
                          lastname={contact.lastname}
                          photoPath={contact.photo_path}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-on-surface truncate block">
                            {contact.firstname} {contact.lastname}
                          </span>
                        </div>
                        <span className="text-xs text-on-surface-variant flex items-center gap-1 flex-shrink-0">
                          <ClockIcon size={12} />
                          {formatDate(contact.last_contact)}
                        </span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Upcoming birthdays */}
            {dashboard?.upcomingBirthdays && dashboard.upcomingBirthdays.length > 0 && (
              <Card variant="outlined" elevation={0}>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <CakeIcon size={18} className="text-tertiary" />
                    <CardTitle className="text-base">Upcoming Birthdays</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {dashboard.upcomingBirthdays.slice(0, 5).map((contact: ContactWithRelations) => (
                      <button
                        key={contact.id}
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="flex items-center gap-3 w-full p-2 rounded-[var(--radius-sm)] hover:bg-on-surface/4 transition-colors text-left cursor-pointer"
                      >
                        <Avatar
                          firstname={contact.firstname}
                          lastname={contact.lastname}
                          photoPath={contact.photo_path}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-on-surface truncate block">
                            {contact.firstname} {contact.lastname}
                          </span>
                        </div>
                        <span className="text-xs text-on-surface-variant flex-shrink-0">
                          {contact.birthday ? formatBirthday(contact.birthday) : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Recently added */}
            {dashboard?.recentContacts && dashboard.recentContacts.length > 0 && (
              <Card variant="outlined" elevation={0} className="md:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Recently Added</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4 overflow-x-auto pb-1">
                    {dashboard.recentContacts.slice(0, 8).map((contact: ContactWithRelations) => (
                      <button
                        key={contact.id}
                        onClick={() => navigate(`/contacts/${contact.id}`)}
                        className="flex flex-col items-center gap-2 min-w-[72px] p-2 rounded-[var(--radius-md)] hover:bg-on-surface/4 transition-colors cursor-pointer"
                      >
                        <Avatar
                          firstname={contact.firstname}
                          lastname={contact.lastname}
                          photoPath={contact.photo_path}
                          size="lg"
                        />
                        <span className="text-xs text-on-surface font-medium text-center truncate w-full">
                          {contact.firstname}
                        </span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
