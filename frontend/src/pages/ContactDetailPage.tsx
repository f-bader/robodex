import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { contactApi, noteApi, eventApi, summaryApi } from '@/lib/api';
import { getPhotoUrl } from '@/lib/utils';
import Layout from '@/components/Layout';
import AppBar from '@/components/AppBar';
import Avatar from '@/components/ui/Avatar';
import Chip from '@/components/ui/Chip';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogTitle, DialogContent, DialogActions } from '@/components/ui/Dialog';
import TextField from '@/components/ui/TextField';
import FAB from '@/components/ui/FAB';
import Divider from '@/components/ui/Divider';
import { showSnackbar } from '@/components/ui/Snackbar';
import EmptyState from '@/components/ui/EmptyState';
import TagAutocomplete from '@/components/TagAutocomplete';
import AttributeAutocomplete from '@/components/AttributeAutocomplete';
import CompanyAutocomplete from '@/components/CompanyAutocomplete';
import {
  EditIcon, DeleteIcon, SaveIcon, PlusIcon,
  MailIcon, LinkIcon, NoteIcon, CakeIcon, ClockIcon,
  BuildingIcon, PersonIcon, EventIcon, PhotoIcon,
  InsightsIcon, RefreshIcon, SparklesIcon, NetworkIcon,
} from '@/components/ui/icons';
import type { CreateContactRequest, UpdateContactRequest, EventWithRole, ContactResponse } from '@robodex/shared';
import { EVENT_ROLE_PRESETS } from '@robodex/shared';

const CONTACT_FREQUENCY_PRESETS = [
  { label: 'Weekly', value: 7 },
  { label: 'Bi-weekly', value: 14 },
  { label: 'Monthly', value: 30 },
  { label: 'Quarterly', value: 90 },
  { label: 'Yearly', value: 365 },
];

type ContactFrequencyMode = 'preset' | 'custom' | 'none';

type SocialLinkPlatform = 'twitter' | 'linkedin' | 'bsky' | 'mastodon' | 'microsoft_mvp_profile';

interface SocialLinkData {
  href: string;
  displayValue: string;
}

function getContactDisplayName(firstname?: string, lastname?: string): string {
  return `${firstname || ''} ${lastname || ''}`.trim();
}

function parsePotentialUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}([/:?#]|$)/i.test(value)) {
      return null;
    }

    try {
      return new URL(`https://${value}`);
    } catch {
      return null;
    }
  }
}

function decodePathPart(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function buildProfileUrl(origin: string, pathname: string): string {
  const url = new URL(origin);
  url.pathname = pathname;
  url.search = '';
  url.hash = '';
  return url.toString();
}

function normalizeTwitterProfile(value: string): SocialLinkData | null {
  const parsedUrl = parsePotentialUrl(value);
  const candidate = parsedUrl
    ? decodePathPart(parsedUrl.pathname.split('/').filter(Boolean)[0] || '')
    : value;
  const username = candidate.trim().replace(/^@+/, '').replace(/^\/+/, '').split(/[/?#]/)[0];

  if (!username || /\s/.test(username)) {
    return null;
  }

  const href = buildProfileUrl('https://x.com', `/${encodeURIComponent(username)}`);
  return { href, displayValue: `@${username}` };
}

function normalizeLinkedInProfile(value: string, displayName?: string): SocialLinkData | null {
  const parsedUrl = parsePotentialUrl(value);
  const slug = parsedUrl
    ? (() => {
      const parts = parsedUrl.pathname.split('/').filter(Boolean);
      const profileIndex = parts.findIndex((part) => part.toLowerCase() === 'in');
      return decodePathPart(profileIndex >= 0 ? parts[profileIndex + 1] || '' : parts[0] || '');
    })()
    : value.trim().replace(/^\/+/, '').replace(/^in\//i, '').split(/[/?#]/)[0];

  if (!slug || /\s|\//.test(slug)) {
    return null;
  }

  const href = buildProfileUrl('https://www.linkedin.com', `/in/${encodeURIComponent(slug)}`);
  return { href, displayValue: displayName || slug };
}

function normalizeBlueskyProfile(value: string): SocialLinkData | null {
  const parsedUrl = parsePotentialUrl(value);
  const candidate = parsedUrl
    ? decodePathPart(parsedUrl.pathname.split('/').filter(Boolean)[1] || '')
    : value;
  const handle = candidate.trim().replace(/^@+/, '').split(/[/?#]/)[0];

  if (!handle || /\s|\//.test(handle)) {
    return null;
  }

  const href = buildProfileUrl('https://bsky.app', `/profile/${encodeURIComponent(handle)}`);
  return { href, displayValue: `@${handle}` };
}

function normalizeMastodonProfile(value: string): SocialLinkData | null {
  const parsedUrl = parsePotentialUrl(value);

  if (parsedUrl) {
    const path = parsedUrl.pathname.replace(/\/+$/, '');
    if (path.startsWith('/@') || path.startsWith('/users/')) {
      const href = buildProfileUrl(parsedUrl.origin, path);
      const pathParts = path.split('/').filter(Boolean);
      const displayValue = path.startsWith('/@')
        ? decodePathPart(path.slice(2))
        : `${decodePathPart(pathParts[1] || '')}@${parsedUrl.hostname}`;
      return {
        href,
        displayValue: displayValue.startsWith('@') ? displayValue : `@${displayValue}`,
      };
    }
  }

  const match = value.trim().match(/^@?([^@\s/]+)@([^@\s/]+)$/);
  if (!match) {
    return null;
  }

  const [, username, instance] = match;
  const href = buildProfileUrl(`https://${instance}`, `/@${encodeURIComponent(username)}`);
  return { href, displayValue: `@${username}@${instance}` };
}

function normalizeMicrosoftMvpProfile(value: string, displayName?: string): SocialLinkData | null {
  const parsedUrl = parsePotentialUrl(value);
  const profileId = parsedUrl
    ? (() => {
      const parts = parsedUrl.pathname.split('/').filter(Boolean);
      const profileIndex = parts.findIndex((part) => part.toLowerCase() === 'profile');
      return decodePathPart(profileIndex >= 0 ? parts[profileIndex + 1] || '' : parts[parts.length - 1] || '');
    })()
    : value.trim().replace(/^\/+/, '').replace(/^([a-z]{2}-[a-z]{2}\/)?mvp\/profile\//i, '').replace(/^profile\//i, '');

  if (!profileId || /\s|\//.test(profileId)) {
    return null;
  }

  const href = buildProfileUrl('https://mvp.microsoft.com', `/en-US/MVP/profile/${encodeURIComponent(profileId)}`);
  return { href, displayValue: displayName || profileId };
}

function getSocialLinkData(platform: SocialLinkPlatform, value: string, displayName?: string): SocialLinkData | null {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    return null;
  }

  switch (platform) {
    case 'twitter':
      return normalizeTwitterProfile(trimmedValue);
    case 'linkedin':
      return normalizeLinkedInProfile(trimmedValue, displayName);
    case 'bsky':
      return normalizeBlueskyProfile(trimmedValue);
    case 'mastodon':
      return normalizeMastodonProfile(trimmedValue);
    case 'microsoft_mvp_profile':
      return normalizeMicrosoftMvpProfile(trimmedValue, displayName);
    default:
      return null;
  }
}

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = id === 'new';

  const [isEditing, setIsEditing] = useState(isNew);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteNoteId, setDeleteNoteId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<CreateContactRequest>>({
    firstname: '',
    lastname: '',
    title: '',
    company: '',
    email: '',
    twitter: '',
    linkedin: '',
    bsky: '',
    mastodon: '',
    microsoft_mvp_profile: '',
    last_contact: '',
    contact_frequency: null,
    birthday: '',
  });
  const [contactFrequencyMode, setContactFrequencyMode] = useState<ContactFrequencyMode>('none');
  const [customFrequency, setCustomFrequency] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<number[]>([]);
  const [selectedAttributes, setSelectedAttributes] = useState<number[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');
  const [newNoteDate, setNewNoteDate] = useState(new Date().toISOString().split('T')[0]);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState('');
  const [editingNoteDate, setEditingNoteDate] = useState('');

  // Event linking state
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedEventRole, setSelectedEventRole] = useState('attendee');
  const [customEventRole, setCustomEventRole] = useState('');

  const getContactNetworkHref = (): string | null => {
    if (!contact?.id) {
      return null;
    }

    const label = `${contact.firstname} ${contact.lastname || ''}`.trim();
    const params = new URLSearchParams({
      q: label,
      focus: `contact:${contact.id}`,
    });

    return `/network?${params.toString()}`;
  };

  const getCompanyNetworkHref = (): string | null => {
    const company = contact?.company?.trim();
    if (!company) {
      return null;
    }

    const params = new URLSearchParams({
      q: company,
      focus: `company:${company.toLowerCase()}`,
    });

    return `/network?${params.toString()}`;
  };

  const { data: contact, isLoading } = useQuery({
    queryKey: ['contact', id],
    queryFn: () => contactApi.getById(id!),
    enabled: !isNew,
  });

  const { data: notes } = useQuery({
    queryKey: ['notes', id],
    queryFn: () => noteApi.getByContact(id!),
    enabled: !isNew,
  });

  const { data: contactEvents } = useQuery({
    queryKey: ['contact-events', id],
    queryFn: () => eventApi.getContactEvents(id!),
    enabled: !isNew,
  });

  const { data: allEvents } = useQuery({
    queryKey: ['events'],
    queryFn: () => eventApi.getAll(),
    enabled: !isNew && showAddEvent,
  });

  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['summary', id],
    queryFn: () => summaryApi.get(id!),
    enabled: !isNew,
  });

  // Compute available events (exclude already-linked ones)
  const linkedEventIds = new Set(contactEvents?.map((e: EventWithRole) => e.id) ?? []);
  const availableEvents = allEvents?.filter((e) => !linkedEventIds.has(e.id)) ?? [];

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: CreateContactRequest) => contactApi.create(data),
    onSuccess: async (response: ContactResponse) => {
      const newContact = response.contact;
      if (photoFile) {
        try {
          await contactApi.uploadPhoto(String(newContact.id), photoFile);
        } catch {
          // Photo upload failed but contact was created
        }
        setPhotoFile(null);
        setPhotoPreview(null);
      }
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      if (response.auto_linked_events && response.auto_linked_events.length > 0) {
        showSnackbar({
          message: `Contact created. Added as attendee to: ${response.auto_linked_events.join(', ')}`,
          type: 'success',
        });
      } else {
        showSnackbar({ message: 'Contact created', type: 'success' });
      }
      navigate(`/contacts/${newContact.id}`);
      setIsEditing(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateContactRequest) => contactApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      showSnackbar({ message: 'Contact updated', type: 'success' });
      setIsEditing(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => contactApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      showSnackbar({ message: 'Contact deleted' });
      navigate('/contacts');
    },
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: (file: File) => contactApi.uploadPhoto(id!, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      setPhotoFile(null);
      setPhotoPreview(null);
      showSnackbar({ message: 'Photo updated', type: 'success' });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () => noteApi.create(id!, { content: newNote, note_date: newNoteDate }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      queryClient.invalidateQueries({ queryKey: ['summary', id] });
      setNewNote('');
      setNewNoteDate(new Date().toISOString().split('T')[0]);
      showSnackbar({ message: 'Note added', type: 'success' });
    },
  });

  const updateNoteMutation = useMutation({
    mutationFn: (noteId: number) => noteApi.update(id!, String(noteId), { content: editingNoteContent, note_date: editingNoteDate }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      setEditingNoteId(null);
      showSnackbar({ message: 'Note updated', type: 'success' });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: number) => noteApi.delete(id!, String(noteId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      queryClient.invalidateQueries({ queryKey: ['summary', id] });
      setDeleteNoteId(null);
      showSnackbar({ message: 'Note deleted' });
    },
  });

  const linkEventMutation = useMutation({
    mutationFn: ({ eventId, request }: { eventId: string; request: { contact_id: number; role: string } }) =>
      eventApi.linkContact(eventId, request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact-events', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setSelectedEventId('');
      setSelectedEventRole('attendee');
      setCustomEventRole('');
      setShowAddEvent(false);
      showSnackbar({ message: 'Linked to event', type: 'success' });
    },
    onError: () => {
      showSnackbar({ message: 'Failed to link to event', type: 'error' });
    },
  });

  const generateSummaryMutation = useMutation({
    mutationFn: () => summaryApi.generate(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['summary', id] });
      showSnackbar({ message: 'Key facts generated', type: 'success' });
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Failed to generate key facts';
      // Try to extract error from axios response
      const axiosErr = err as { response?: { data?: { error?: string } } };
      const serverMessage = axiosErr?.response?.data?.error;
      showSnackbar({ message: serverMessage || message, type: 'error' });
    },
  });

  // Initialize form data from contact
  useEffect(() => {
    if (contact) {
      const contactFrequency = contact.contact_frequency ?? null;
      const isPresetFrequency = contactFrequency !== null && CONTACT_FREQUENCY_PRESETS.some((preset) => preset.value === contactFrequency);

      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        firstname: contact.firstname,
        lastname: contact.lastname || '',
        title: contact.title || '',
        company: contact.company || '',
        email: contact.email || '',
        twitter: contact.twitter || '',
        linkedin: contact.linkedin || '',
        bsky: contact.bsky || '',
        mastodon: contact.mastodon || '',
        microsoft_mvp_profile: contact.microsoft_mvp_profile || '',
        last_contact: contact.last_contact || '',
        contact_frequency: contactFrequency,
        birthday: contact.birthday || '',
      });
      setContactFrequencyMode(contactFrequency === null ? 'none' : isPresetFrequency ? 'preset' : 'custom');
      setCustomFrequency(contactFrequency !== null && !isPresetFrequency ? String(contactFrequency) : '');
      setSelectedTags(contact.tags?.map((t) => t.id) || []);
      setSelectedAttributes(contact.attributes?.map((a) => a.id) || []);
    }
  }, [contact]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!formData.firstname) {
      showSnackbar({ message: 'First name is required', type: 'error' });
      return;
    }

    let contactFrequency: number | null;
    if (contactFrequencyMode === 'none') {
      contactFrequency = null;
    } else if (contactFrequencyMode === 'custom') {
      const parsedFrequency = Number.parseInt(customFrequency, 10);
      if (!Number.isInteger(parsedFrequency) || parsedFrequency < 1 || parsedFrequency > 3650) {
        showSnackbar({ message: 'Custom contact frequency must be between 1 and 3650 days', type: 'error' });
        return;
      }
      contactFrequency = parsedFrequency;
    } else {
      contactFrequency = formData.contact_frequency ?? null;
    }

    const data = {
      ...formData,
      firstname: formData.firstname!,
      contact_frequency: contactFrequency,
      tag_ids: selectedTags,
      attribute_ids: selectedAttributes,
    };
    if (isNew) {
      createMutation.mutate(data as CreateContactRequest);
    } else {
      updateMutation.mutate(data as UpdateContactRequest);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    if (contact) {
      const contactFrequency = contact.contact_frequency ?? null;
      const isPresetFrequency = contactFrequency !== null && CONTACT_FREQUENCY_PRESETS.some((preset) => preset.value === contactFrequency);

      setFormData({
        firstname: contact.firstname,
        lastname: contact.lastname || '',
        title: contact.title || '',
        company: contact.company || '',
        email: contact.email || '',
        twitter: contact.twitter || '',
        linkedin: contact.linkedin || '',
        bsky: contact.bsky || '',
        mastodon: contact.mastodon || '',
        microsoft_mvp_profile: contact.microsoft_mvp_profile || '',
        last_contact: contact.last_contact || '',
        contact_frequency: contactFrequency,
        birthday: contact.birthday || '',
      });
      setContactFrequencyMode(contactFrequency === null ? 'none' : isPresetFrequency ? 'preset' : 'custom');
      setCustomFrequency(contactFrequency !== null && !isPresetFrequency ? String(contactFrequency) : '');
      setSelectedTags(contact.tags?.map((t) => t.id) || []);
      setSelectedAttributes(contact.attributes?.map((a) => a.id) || []);
    }
  };

  const handleLinkEvent = () => {
    if (!selectedEventId || !id) return;
    const role = selectedEventRole === 'custom' ? customEventRole : selectedEventRole;
    if (!role.trim()) {
      showSnackbar({ message: 'Please enter a role', type: 'error' });
      return;
    }
    linkEventMutation.mutate({
      eventId: selectedEventId,
      request: { contact_id: parseInt(id), role: role.trim() },
    });
  };

  const photoUrl = photoPreview || (contact?.photo_path ? getPhotoUrl(contact.photo_path) : null);
  const contactDisplayName = getContactDisplayName(contact?.firstname, contact?.lastname);

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <AppBar
        title={isNew ? 'New Contact' : `${contact?.firstname || ''} ${contact?.lastname || ''}`.trim()}
        showBack
        onBack={() => navigate('/contacts')}
        actions={
          isEditing ? (
            <div className="flex items-center gap-2">
              {!isNew && (
                <Button variant="text" size="sm" onClick={handleCancelEdit}>
                  Cancel
                </Button>
              )}
              <Button variant="filled" size="sm" onClick={handleSave}>
                <SaveIcon size={16} />
                {isNew ? 'Create' : 'Save'}
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <Button variant="text" size="sm" onClick={() => setIsEditing(true)}>
                <EditIcon size={16} />
                Edit
              </Button>
              <Button variant="text" size="sm" onClick={() => setDeleteDialogOpen(true)} className="text-error">
                <DeleteIcon size={16} />
              </Button>
            </div>
          )
        }
      />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
        {/* Hero: Photo + Name */}
        <Card variant="filled" elevation={0}>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6">
              {/* Photo */}
              <div className="relative flex-shrink-0">
                {photoUrl ? (
                  <img src={photoUrl} alt="" className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover" />
                ) : (
                  <Avatar
                    firstname={formData.firstname || '?'}
                    lastname={formData.lastname}
                    size="xl"
                    className="w-24 h-24 sm:w-28 sm:h-28 text-3xl"
                  />
                )}
                {isEditing && (
                  <label className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center cursor-pointer shadow-[var(--shadow-elevation-2)] hover:shadow-[var(--shadow-elevation-3)] transition-shadow">
                    <PhotoIcon size={16} />
                    <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                  </label>
                )}
                {photoFile && !isNew && (
                  <button
                    onClick={() => uploadPhotoMutation.mutate(photoFile)}
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-xs bg-primary text-on-primary px-3 py-1 rounded-full shadow-sm whitespace-nowrap cursor-pointer"
                  >
                    Upload
                  </button>
                )}
              </div>

              {/* Name + Basic Info */}
              <div className="flex-1 min-w-0 text-center sm:text-left">
                {isEditing ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextField
                      label="First Name *"
                      value={formData.firstname}
                      onChange={(e) => setFormData({ ...formData, firstname: (e.target as HTMLInputElement).value })}
                      required
                    />
                    <TextField
                      label="Last Name"
                      value={formData.lastname}
                      onChange={(e) => setFormData({ ...formData, lastname: (e.target as HTMLInputElement).value })}
                    />
                    <TextField
                      label="Title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: (e.target as HTMLInputElement).value })}
                      placeholder="e.g. CEO, Software Engineer"
                    />
                    <CompanyAutocomplete
                      value={formData.company || ''}
                      onChange={(value) => setFormData({ ...formData, company: value })}
                    />
                    <TextField
                      label="Email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: (e.target as HTMLInputElement).value })}
                      startIcon={<MailIcon />}
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                      <h2 className="text-2xl font-medium text-on-surface">
                        {contact?.firstname} {contact?.lastname}
                      </h2>
                      {getContactNetworkHref() && (
                        <button
                          type="button"
                          onClick={() => navigate(getContactNetworkHref() || '/network')}
                          className="flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:text-primary hover:bg-primary/8 transition-colors cursor-pointer"
                          aria-label="Open in network"
                          title="Open in network"
                        >
                          <NetworkIcon size={18} />
                        </button>
                      )}
                    </div>
                    {contact?.title && (
                      <p className="text-on-surface-variant text-sm mt-0.5 justify-center sm:justify-start">
                        {contact.title}
                      </p>
                    )}
                    {contact?.company && (
                      <button
                        type="button"
                        onClick={() => navigate(getCompanyNetworkHref() || '/network')}
                        className="text-on-surface-variant flex items-center gap-1.5 justify-center sm:justify-start mt-1 hover:text-primary transition-colors cursor-pointer"
                      >
                        <BuildingIcon size={16} />
                        {contact.company}
                      </button>
                    )}
                    {contact?.email && (
                      <a
                        href={`mailto:${contact.email}`}
                        className="text-sm text-primary hover:underline flex items-center gap-1.5 justify-center sm:justify-start mt-1"
                      >
                        <MailIcon size={16} />
                        {contact.email}
                      </a>
                    )}
                    {/* Tags */}
                    {contact?.tags && contact.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start mt-3">
                        {contact.tags.map((tag) => (
                          <Chip key={tag.id} label={tag.name} variant="tonal" size="sm" />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left: Tags, Attributes, Social, Dates */}
          <div className="space-y-4">
            {/* Tags */}
            <Card variant="outlined" elevation={0}>
              <CardHeader className="pb-1">
                <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Tags</CardTitle>
              </CardHeader>
              <CardContent>
                <TagAutocomplete
                  selectedTags={selectedTags}
                  onTagsChange={setSelectedTags}
                  disabled={!isEditing}
                />
              </CardContent>
            </Card>

            {/* Attributes */}
            <Card variant="outlined" elevation={0}>
              <CardHeader className="pb-1">
                <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Attributes</CardTitle>
              </CardHeader>
              <CardContent>
                <AttributeAutocomplete
                  selectedAttributes={selectedAttributes}
                  onAttributesChange={setSelectedAttributes}
                  disabled={!isEditing}
                />
              </CardContent>
            </Card>

            {/* Social Links */}
            {isEditing ? (
              <Card variant="outlined" elevation={0}>
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Social</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <TextField label="Twitter" value={formData.twitter} onChange={(e) => setFormData({ ...formData, twitter: (e.target as HTMLInputElement).value })} placeholder="@username" startIcon={<LinkIcon />} />
                  <TextField label="LinkedIn" value={formData.linkedin} onChange={(e) => setFormData({ ...formData, linkedin: (e.target as HTMLInputElement).value })} placeholder="username" startIcon={<LinkIcon />} />
                  <TextField label="Bluesky" value={formData.bsky} onChange={(e) => setFormData({ ...formData, bsky: (e.target as HTMLInputElement).value })} placeholder="@user.bsky.social" startIcon={<LinkIcon />} />
                  <TextField label="Mastodon" value={formData.mastodon} onChange={(e) => setFormData({ ...formData, mastodon: (e.target as HTMLInputElement).value })} placeholder="@user@instance" startIcon={<LinkIcon />} />
                  <TextField label="Microsoft MVP" value={formData.microsoft_mvp_profile} onChange={(e) => setFormData({ ...formData, microsoft_mvp_profile: (e.target as HTMLInputElement).value })} placeholder="profile URL or profile ID" startIcon={<LinkIcon />} />
                </CardContent>
              </Card>
            ) : (
              (contact?.twitter || contact?.linkedin || contact?.bsky || contact?.mastodon || contact?.microsoft_mvp_profile) && (
                <Card variant="outlined" elevation={0}>
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Social</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {contact?.twitter && <InfoRow icon={<LinkIcon size={16} />} label="Twitter" value={contact.twitter} link={getSocialLinkData('twitter', contact.twitter)} />}
                      {contact?.linkedin && <InfoRow icon={<LinkIcon size={16} />} label="LinkedIn" value={contact.linkedin} link={getSocialLinkData('linkedin', contact.linkedin, contactDisplayName)} />}
                      {contact?.bsky && <InfoRow icon={<LinkIcon size={16} />} label="Bluesky" value={contact.bsky} link={getSocialLinkData('bsky', contact.bsky)} />}
                      {contact?.mastodon && <InfoRow icon={<LinkIcon size={16} />} label="Mastodon" value={contact.mastodon} link={getSocialLinkData('mastodon', contact.mastodon)} />}
                      {contact?.microsoft_mvp_profile && <InfoRow icon={<LinkIcon size={16} />} label="Microsoft MVP" value={contact.microsoft_mvp_profile} link={getSocialLinkData('microsoft_mvp_profile', contact.microsoft_mvp_profile, contactDisplayName)} />}
                    </div>
                  </CardContent>
                </Card>
              )
            )}

            {/* Events */}
            {!isNew && (
              <Card variant="outlined" elevation={0}>
                <CardHeader className="pb-1">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">
                      Events
                      {contactEvents && contactEvents.length > 0 && (
                        <span className="ml-1">({contactEvents.length})</span>
                      )}
                    </CardTitle>
                    {!showAddEvent && (
                      <button
                        onClick={() => setShowAddEvent(true)}
                        className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors cursor-pointer"
                        data-testid="add-to-event-button"
                      >
                        <PlusIcon size={14} />
                        Add to Event
                      </button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Existing linked events */}
                  {contactEvents && contactEvents.length > 0 ? (
                    <div className="space-y-1">
                      {contactEvents.map((event: EventWithRole) => (
                        <button
                          key={event.id}
                          onClick={() => navigate(`/events/${event.id}`)}
                          className="flex items-center gap-2 w-full p-2 rounded-[var(--radius-sm)] hover:bg-on-surface/4 transition-colors text-left cursor-pointer"
                        >
                          <EventIcon size={16} className="text-on-surface-variant flex-shrink-0" />
                          <span className="text-sm text-on-surface truncate flex-1">{event.name}</span>
                          {event.role && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container flex-shrink-0">
                              {event.role}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    !showAddEvent && (
                      <EmptyState
                        icon={<EventIcon />}
                        title="No events"
                        description="Link this contact to events they attended"
                        className="py-6"
                      />
                    )
                  )}

                  {/* Add to Event form */}
                  {showAddEvent && (
                    <div className="mt-3 p-3 rounded-[var(--radius-md)] bg-surface-container space-y-3">
                      <label className="block text-sm font-medium text-on-surface-variant">
                        Select Event
                      </label>
                      <select
                        value={selectedEventId}
                        onChange={(e) => setSelectedEventId(e.target.value)}
                        className="w-full h-10 px-3 rounded-[var(--radius-sm)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                        data-testid="event-select"
                      >
                        <option value="">Choose an event...</option>
                        {availableEvents.map((event) => (
                          <option key={event.id} value={String(event.id)}>
                            {event.name}
                          </option>
                        ))}
                      </select>

                      {selectedEventId && (
                        <div className="flex items-center gap-3 flex-wrap">
                          <label className="text-sm font-medium text-on-surface-variant">Role:</label>
                          <select
                            value={selectedEventRole}
                            onChange={(e) => {
                              setSelectedEventRole(e.target.value);
                              if (e.target.value !== 'custom') {
                                setCustomEventRole('');
                              }
                            }}
                            className="h-8 px-2 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                            data-testid="event-role-select"
                          >
                            {EVENT_ROLE_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                            <option value="custom">Custom...</option>
                          </select>
                          {selectedEventRole === 'custom' && (
                            <input
                              value={customEventRole}
                              onChange={(e) => setCustomEventRole(e.target.value)}
                              placeholder="Custom role"
                              className="h-8 w-36 px-2 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface focus:outline-none focus:border-primary"
                              data-testid="custom-role-input"
                            />
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="tonal"
                          onClick={handleLinkEvent}
                          disabled={!selectedEventId}
                          data-testid="link-event-button"
                        >
                          <PlusIcon size={16} />
                          Add
                        </Button>
                        <Button
                          size="sm"
                          variant="text"
                          onClick={() => {
                            setShowAddEvent(false);
                            setSelectedEventId('');
                            setSelectedEventRole('attendee');
                            setCustomEventRole('');
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right: Key Facts + Dates + Notes */}
          <div className="lg:col-span-2 space-y-4">
            {/* Key Facts (AI Summary) */}
            {!isNew && (
              <Card variant="outlined" elevation={0}>
                <CardHeader className="pb-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <InsightsIcon size={18} className="text-primary" />
                      <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Key Facts</CardTitle>
                    </div>
                    {summaryData?.summary && (
                      <button
                        onClick={() => generateSummaryMutation.mutate()}
                        disabled={generateSummaryMutation.isPending}
                        className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors cursor-pointer disabled:opacity-38"
                        title="Regenerate key facts"
                      >
                        <RefreshIcon size={14} className={generateSummaryMutation.isPending ? 'animate-spin' : ''} />
                        {generateSummaryMutation.isPending ? 'Generating...' : 'Refresh'}
                      </button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {summaryLoading ? (
                    <div className="flex items-center justify-center py-4">
                      <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : summaryData?.summary ? (
                    <div>
                      <ul className="space-y-2">
                        {summaryData.summary.map((fact, index) => (
                          <li key={index} className="flex gap-2 text-sm text-on-surface">
                            <SparklesIcon size={16} className="text-primary flex-shrink-0 mt-0.5" />
                            <span>{fact}</span>
                          </li>
                        ))}
                      </ul>
                      {summaryData.stale && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-on-surface-variant bg-surface-container rounded-[var(--radius-sm)] px-3 py-2">
                          <InsightsIcon size={14} className="text-primary flex-shrink-0" />
                          <span>New notes available since last summary.</span>
                          <button
                            onClick={() => generateSummaryMutation.mutate()}
                            disabled={generateSummaryMutation.isPending}
                            className="text-primary hover:text-primary/80 font-medium cursor-pointer disabled:opacity-38"
                          >
                            {generateSummaryMutation.isPending ? 'Updating...' : 'Update'}
                          </button>
                        </div>
                      )}
                      {summaryData.updated_at && (
                        <p className="text-[10px] text-on-surface-variant/60 mt-2 text-right">
                          Generated {new Date(summaryData.updated_at).toLocaleDateString()} via {summaryData.llm_provider}/{summaryData.llm_model}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-sm text-on-surface-variant mb-3">
                        {(summaryData?.current_notes_count ?? 0) > 0
                          ? 'Generate AI-powered key facts from notes'
                          : 'Add notes to enable AI key facts'}
                      </p>
                      {(summaryData?.current_notes_count ?? 0) > 0 && (
                        <Button
                          variant="tonal"
                          size="sm"
                          onClick={() => generateSummaryMutation.mutate()}
                          disabled={generateSummaryMutation.isPending}
                        >
                          <InsightsIcon size={14} />
                          {generateSummaryMutation.isPending ? 'Generating...' : 'Generate Key Facts'}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Dates & Frequency */}
            <Card variant="outlined" elevation={0}>
              <CardHeader className="pb-1">
                <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Tracking</CardTitle>
              </CardHeader>
              <CardContent>
                {isEditing ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <TextField
                        label="Last Contact"
                        type="date"
                        value={formData.last_contact}
                        onChange={(e) => setFormData({ ...formData, last_contact: (e.target as HTMLInputElement).value })}
                        startIcon={<ClockIcon />}
                      />
                      <TextField
                        label="Birthday"
                        type="date"
                        value={formData.birthday}
                        onChange={(e) => setFormData({ ...formData, birthday: (e.target as HTMLInputElement).value })}
                        startIcon={<CakeIcon />}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-on-surface-variant mb-2">Contact Frequency</label>
                      <div className="flex flex-wrap gap-2">
                        {CONTACT_FREQUENCY_PRESETS.map((preset) => (
                          <Chip
                            key={preset.label}
                            label={preset.label}
                            variant="outlined"
                            size="sm"
                            selected={contactFrequencyMode === 'preset' && formData.contact_frequency === preset.value}
                            onClick={() => {
                              setContactFrequencyMode('preset');
                              setFormData({ ...formData, contact_frequency: preset.value });
                              setCustomFrequency('');
                            }}
                          />
                        ))}
                        <Chip
                          label="Custom"
                          variant="outlined"
                          size="sm"
                          selected={contactFrequencyMode === 'custom'}
                          onClick={() => {
                            setContactFrequencyMode('custom');
                            setFormData({
                              ...formData,
                              contact_frequency: customFrequency ? Number.parseInt(customFrequency, 10) || null : formData.contact_frequency ?? null,
                            });
                          }}
                        />
                        <Chip
                          label="None"
                          variant="outlined"
                          size="sm"
                          selected={contactFrequencyMode === 'none'}
                          onClick={() => {
                            setContactFrequencyMode('none');
                            setFormData({ ...formData, contact_frequency: null });
                            setCustomFrequency('');
                          }}
                        />
                      </div>
                      {contactFrequencyMode === 'custom' && (
                        <div className="mt-2 max-w-[200px]">
                          <TextField
                            label="Days"
                            type="number"
                            value={customFrequency}
                            onChange={(e) => {
                              const nextValue = (e.target as HTMLInputElement).value;
                              const parsedValue = Number.parseInt(nextValue, 10);
                              setCustomFrequency(nextValue);
                              setFormData({
                                ...formData,
                                contact_frequency: Number.isInteger(parsedValue) ? parsedValue : null,
                              });
                            }}
                            placeholder="Days"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant">
                        <ClockIcon size={18} />
                      </div>
                      <div>
                        <div className="text-xs text-on-surface-variant">Last Contact</div>
                        <div className="text-sm font-medium text-on-surface">
                          {contact?.last_contact ? new Date(contact.last_contact).toLocaleDateString() : 'Not set'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant">
                        <CakeIcon size={18} />
                      </div>
                      <div>
                        <div className="text-xs text-on-surface-variant">Birthday</div>
                        <div className="text-sm font-medium text-on-surface">
                          {contact?.birthday ? new Date(contact.birthday + 'T00:00:00').toLocaleDateString() : 'Not set'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant">
                        <PersonIcon size={18} />
                      </div>
                      <div>
                        <div className="text-xs text-on-surface-variant">Frequency</div>
                        <div className="text-sm font-medium text-on-surface">
                          {contact?.contact_frequency ? `Every ${contact.contact_frequency} days` : 'Not set'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Notes */}
            {!isNew && (
              <Card variant="outlined" elevation={0}>
                <CardHeader className="pb-1">
                  <div className="flex items-center gap-2">
                    <NoteIcon size={18} className="text-on-surface-variant" />
                    <CardTitle className="text-sm uppercase tracking-wide text-on-surface-variant font-medium">Notes</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Add Note */}
                  <div className="p-3 bg-surface-container rounded-[var(--radius-sm)] mb-4">
                    <textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none min-h-[60px] resize-y"
                      placeholder="Write a note..."
                    />
                    <div className="flex items-center gap-2 mt-2">
                      <input
                        type="date"
                        value={newNoteDate}
                        onChange={(e) => setNewNoteDate(e.target.value)}
                        className="text-xs text-on-surface-variant bg-transparent border border-outline-variant rounded px-2 py-1 focus:outline-none focus:border-primary"
                      />
                      <div className="flex-1" />
                      <Button
                        variant="tonal"
                        size="sm"
                        onClick={() => addNoteMutation.mutate()}
                        disabled={!newNote.trim()}
                      >
                        <PlusIcon size={14} />
                        Add
                      </Button>
                    </div>
                  </div>

                  {/* Notes list */}
                  {notes && notes.length > 0 ? (
                    <div className="space-y-0">
                      {notes.map((note, index) => (
                        <div key={note.id}>
                          {index > 0 && <Divider className="my-2" />}
                          {editingNoteId === note.id ? (
                            <div className="py-2">
                              <textarea
                                value={editingNoteContent}
                                onChange={(e) => setEditingNoteContent(e.target.value)}
                                className="w-full bg-surface-container rounded-[var(--radius-xs)] px-3 py-2 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[60px] resize-y"
                              />
                              <div className="flex items-center gap-2 mt-2">
                                <input
                                  type="date"
                                  value={editingNoteDate}
                                  onChange={(e) => setEditingNoteDate(e.target.value)}
                                  className="text-xs text-on-surface-variant bg-transparent border border-outline-variant rounded px-2 py-1 focus:outline-none focus:border-primary"
                                />
                                <div className="flex-1" />
                                <Button variant="text" size="sm" onClick={() => setEditingNoteId(null)}>
                                  Cancel
                                </Button>
                                <Button variant="tonal" size="sm" onClick={() => updateNoteMutation.mutate(note.id)} disabled={!editingNoteContent.trim()}>
                                  Save
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="py-2 group">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <p className="text-sm text-on-surface whitespace-pre-wrap">{note.content}</p>
                                  <p className="text-xs text-on-surface-variant mt-1">
                                    {new Date(note.note_date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                                  </p>
                                </div>
                                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                  <Button
                                    variant="text"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => {
                                      setEditingNoteId(note.id);
                                      setEditingNoteContent(note.content);
                                      setEditingNoteDate(note.note_date);
                                    }}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    variant="text"
                                    size="sm"
                                    className="h-7 px-2 text-xs text-error"
                                    onClick={() => setDeleteNoteId(note.id)}
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-on-surface-variant text-center py-4">
                      No notes yet
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      {/* Edit FAB (view mode, mobile only) */}
      {!isNew && !isEditing && (
        <FAB
          icon={<EditIcon />}
          onClick={() => setIsEditing(true)}
          className="fixed right-4 bottom-20 z-20 lg:hidden"
        />
      )}

      {/* Save FAB (edit mode, mobile only) */}
      {isEditing && (
        <FAB
          icon={<SaveIcon />}
          label={isNew ? 'Create' : 'Save'}
          onClick={handleSave}
          className="fixed right-4 bottom-20 z-20 lg:hidden"
        />
      )}

      {/* Delete dialog */}
      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>Delete Contact</DialogTitle>
        <DialogContent>
          Are you sure you want to delete {contact?.firstname} {contact?.lastname}? This contact will be moved to the recycle bin.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button variant="destructive" onClick={() => { deleteMutation.mutate(); setDeleteDialogOpen(false); }}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* Delete note dialog */}
      <Dialog open={deleteNoteId !== null} onClose={() => setDeleteNoteId(null)}>
        <DialogTitle>Delete Note</DialogTitle>
        <DialogContent>Are you sure you want to delete this note?</DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDeleteNoteId(null)}>Cancel</Button>
          <Button variant="destructive" onClick={() => { if (deleteNoteId) deleteNoteMutation.mutate(deleteNoteId); }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Layout>
  );
}

function InfoRow({
  icon,
  label,
  value,
  link,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  link?: SocialLinkData | null;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-on-surface-variant">{icon}</span>
      <span className="text-xs text-on-surface-variant w-24 shrink-0 pt-0.5">{label}</span>
      {link ? (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-primary hover:underline break-all"
        >
          {link.displayValue}
        </a>
      ) : (
        <span className="text-sm text-on-surface break-all">{value}</span>
      )}
    </div>
  );
}
