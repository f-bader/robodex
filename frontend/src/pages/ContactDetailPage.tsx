import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { contactApi, noteApi } from '@/lib/api';
import { getPhotoUrl } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import TagAutocomplete from '@/components/TagAutocomplete';
import AttributeAutocomplete from '@/components/AttributeAutocomplete';
import type { CreateContactRequest, UpdateContactRequest } from '@robodex/shared';

const CONTACT_FREQUENCY_PRESETS = [
  { label: 'Weekly', value: 7 },
  { label: 'Bi-weekly', value: 14 },
  { label: 'Monthly', value: 30 },
  { label: 'Quarterly', value: 90 },
  { label: 'Yearly', value: 365 },
  { label: 'Custom', value: null },
];

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = id === 'new';

  const [isEditing, setIsEditing] = useState(isNew);
  const [formData, setFormData] = useState<Partial<CreateContactRequest>>({
    firstname: '',
    lastname: '',
    company: '',
    email: '',
    twitter: '',
    linkedin: '',
    bsky: '',
    mastodon: '',
    last_contact: '',
    contact_frequency: undefined,
    birthday: '',
  });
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

  // Fetch contact data
  const { data: contact, isLoading } = useQuery({
    queryKey: ['contact', id],
    queryFn: () => contactApi.getById(id!),
    enabled: !isNew,
  });

  // Fetch notes
  const { data: notes } = useQuery({
    queryKey: ['notes', id],
    queryFn: () => noteApi.getByContact(id!),
    enabled: !isNew,
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: (data: CreateContactRequest) => contactApi.create(data),
    onSuccess: async (newContact) => {
      // Upload pending photo if the user selected one during creation
      if (photoFile) {
        try {
          await contactApi.uploadPhoto(String(newContact.id), photoFile);
        } catch {
          // Photo upload failed but contact was created -- continue to the
          // new contact page where the user can retry the upload.
        }
        setPhotoFile(null);
        setPhotoPreview(null);
      }
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      navigate(`/contacts/${newContact.id}`);
      setIsEditing(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: UpdateContactRequest) => contactApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      setIsEditing(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => contactApi.delete(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      navigate('/contacts');
    },
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: (file: File) => contactApi.uploadPhoto(id!, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      setPhotoFile(null);
      setPhotoPreview(null);
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () =>
      noteApi.create(id!, {
        content: newNote,
        note_date: newNoteDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      setNewNote('');
      setNewNoteDate(new Date().toISOString().split('T')[0]);
    },
  });

  const updateNoteMutation = useMutation({
    mutationFn: (noteId: number) =>
      noteApi.update(id!, String(noteId), {
        content: editingNoteContent,
        note_date: editingNoteDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
      setEditingNoteId(null);
      setEditingNoteContent('');
      setEditingNoteDate('');
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: number) => noteApi.delete(id!, String(noteId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', id] });
    },
  });

  // Initialize form data from contact
  useEffect(() => {
    if (contact) {
      console.log('[ContactDetailPage] Loading contact:', {
        contactId: contact.id,
        contactTags: contact.tags,
        contactAttributes: contact.attributes,
      });
      
      setFormData({
        firstname: contact.firstname,
        lastname: contact.lastname || '',
        company: contact.company || '',
        email: contact.email || '',
        twitter: contact.twitter || '',
        linkedin: contact.linkedin || '',
        bsky: contact.bsky || '',
        mastodon: contact.mastodon || '',
        last_contact: contact.last_contact || '',
        contact_frequency: contact.contact_frequency || undefined,
        birthday: contact.birthday || '',
      });
      
      const tagIds = contact.tags?.map((t) => t.id) || [];
      const attrIds = contact.attributes?.map((a) => a.id) || [];
      
      console.log('[ContactDetailPage] Setting tags and attributes:', {
        tagIds,
        attrIds,
      });
      
      setSelectedTags(tagIds);
      setSelectedAttributes(attrIds);
    }
  }, [contact]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!formData.firstname) {
      alert('First name is required');
      return;
    }

    const data: CreateContactRequest | UpdateContactRequest = {
      ...formData,
      firstname: formData.firstname!,
      tag_ids: selectedTags,
      attribute_ids: selectedAttributes,
    };

    if (isNew) {
      createMutation.mutate(data as CreateContactRequest);
    } else {
      updateMutation.mutate(data as UpdateContactRequest);
    }
  };

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this contact?')) {
      deleteMutation.mutate();
    }
  };

  const handlePhotoUpload = () => {
    if (photoFile) {
      uploadPhotoMutation.mutate(photoFile);
    }
  };

  const getInitials = (firstname: string, lastname?: string) => {
    if (lastname) {
      return `${firstname[0]}${lastname[0]}`.toUpperCase();
    }
    return firstname.slice(0, 2).toUpperCase();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        Loading contact...
      </div>
    );
  }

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
              <button
                onClick={() => navigate('/contacts')}
                className="text-xl text-gray-600 hover:text-primary"
              >
                Contacts
              </button>
              <span className="text-gray-400">→</span>
              <h1 className="text-xl font-bold text-gray-900">
                {isNew ? 'New Contact' : contact?.firstname}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {!isNew && !isEditing && (
                <>
                  <Button variant="outline" onClick={() => setIsEditing(true)}>
                    Edit
                  </Button>
                  <Button variant="destructive" onClick={handleDelete}>
                    Delete
                  </Button>
                </>
              )}
              {isEditing && (
                <>
                  {!isNew && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsEditing(false);
                        if (contact) {
                          setFormData({
                            firstname: contact.firstname,
                            lastname: contact.lastname || '',
                            company: contact.company || '',
                            email: contact.email || '',
                            twitter: contact.twitter || '',
                            linkedin: contact.linkedin || '',
                            bsky: contact.bsky || '',
                            mastodon: contact.mastodon || '',
                            last_contact: contact.last_contact || '',
                            contact_frequency: contact.contact_frequency || undefined,
                            birthday: contact.birthday || '',
                          });
                        }
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button onClick={handleSave}>
                    {isNew ? 'Create' : 'Save'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Photo and Basic Info */}
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-6">
                {/* Photo */}
                <div className="flex flex-col items-center mb-6">
                  {photoPreview || (contact?.photo_path && getPhotoUrl(contact.photo_path)) ? (
                    <img
                      src={photoPreview || getPhotoUrl(contact!.photo_path!)!}
                      alt={formData.firstname}
                      className="w-32 h-32 rounded-full object-cover mb-4"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-4xl font-medium mb-4">
                      {formData.firstname
                        ? getInitials(formData.firstname, formData.lastname)
                        : '?'}
                    </div>
                  )}

                  {isEditing && (
                    <div className="w-full">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                      />
                      {photoFile && !isNew && (
                        <Button
                          size="sm"
                          className="w-full mt-2"
                          onClick={handlePhotoUpload}
                        >
                          Upload Photo
                        </Button>
                      )}
                      {photoFile && isNew && (
                        <p className="text-xs text-gray-500 mt-2 text-center">
                          Photo will be uploaded when you create the contact.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Name (view mode) */}
                {!isEditing && (
                  <div className="text-center">
                    <h2 className="text-2xl font-bold mb-1">
                      {contact?.firstname} {contact?.lastname}
                    </h2>
                    {contact?.company && (
                      <p className="text-muted-foreground mb-4">{contact.company}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Tags */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-lg">Tags</CardTitle>
              </CardHeader>
              <CardContent>
                <TagAutocomplete
                  selectedTags={selectedTags}
                  onTagsChange={setSelectedTags}
                  disabled={!isEditing}
                />
              </CardContent>
            </Card>

            {/* Personal Attributes */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="text-lg">Personal Attributes</CardTitle>
              </CardHeader>
              <CardContent>
                <AttributeAutocomplete
                  selectedAttributes={selectedAttributes}
                  onAttributesChange={setSelectedAttributes}
                  disabled={!isEditing}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Details and Notes */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Basic Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      First Name <span className="text-red-500">*</span>
                    </label>
                    {isEditing ? (
                      <Input
                        value={formData.firstname}
                        onChange={(e) =>
                          setFormData({ ...formData, firstname: e.target.value })
                        }
                        required
                      />
                    ) : (
                      <p className="text-gray-900">{contact?.firstname}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Last Name</label>
                    {isEditing ? (
                      <Input
                        value={formData.lastname}
                        onChange={(e) =>
                          setFormData({ ...formData, lastname: e.target.value })
                        }
                      />
                    ) : (
                      <p className="text-gray-900">{contact?.lastname || '—'}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Company</label>
                  {isEditing ? (
                    <Input
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    />
                  ) : (
                    <p className="text-gray-900">{contact?.company || '—'}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Email</label>
                  {isEditing ? (
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  ) : (
                    <p className="text-gray-900">
                      {contact?.email ? (
                        <a
                          href={`mailto:${contact.email}`}
                          className="text-primary hover:underline"
                        >
                          {contact.email}
                        </a>
                      ) : (
                        '—'
                      )}
                    </p>
                  )}
                </div>

                {/* Social Links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Twitter</label>
                    {isEditing ? (
                      <Input
                        value={formData.twitter}
                        onChange={(e) =>
                          setFormData({ ...formData, twitter: e.target.value })
                        }
                        placeholder="@username"
                      />
                    ) : (
                      <p className="text-gray-900">{contact?.twitter || '—'}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">LinkedIn</label>
                    {isEditing ? (
                      <Input
                        value={formData.linkedin}
                        onChange={(e) =>
                          setFormData({ ...formData, linkedin: e.target.value })
                        }
                        placeholder="username"
                      />
                    ) : (
                      <p className="text-gray-900">{contact?.linkedin || '—'}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Bluesky</label>
                    {isEditing ? (
                      <Input
                        value={formData.bsky}
                        onChange={(e) => setFormData({ ...formData, bsky: e.target.value })}
                        placeholder="@username.bsky.social"
                      />
                    ) : (
                      <p className="text-gray-900">{contact?.bsky || '—'}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Mastodon</label>
                    {isEditing ? (
                      <Input
                        value={formData.mastodon}
                        onChange={(e) =>
                          setFormData({ ...formData, mastodon: e.target.value })
                        }
                        placeholder="@username@instance.social"
                      />
                    ) : (
                      <p className="text-gray-900">{contact?.mastodon || '—'}</p>
                    )}
                  </div>
                </div>

                {/* Contact Tracking */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Last Contact</label>
                    {isEditing ? (
                      <Input
                        type="date"
                        value={formData.last_contact}
                        onChange={(e) =>
                          setFormData({ ...formData, last_contact: e.target.value })
                        }
                      />
                    ) : (
                      <p className="text-gray-900">
                        {contact?.last_contact
                          ? new Date(contact.last_contact).toLocaleDateString()
                          : '—'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Birthday</label>
                    {isEditing ? (
                      <Input
                        type="date"
                        value={formData.birthday}
                        onChange={(e) =>
                          setFormData({ ...formData, birthday: e.target.value })
                        }
                      />
                    ) : (
                      <p className="text-gray-900">
                        {contact?.birthday
                          ? new Date(contact.birthday).toLocaleDateString()
                          : '—'}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Contact Frequency</label>
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {CONTACT_FREQUENCY_PRESETS.map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              if (preset.value === null) {
                                setFormData({ ...formData, contact_frequency: undefined });
                              } else {
                                setFormData({ ...formData, contact_frequency: preset.value });
                                setCustomFrequency('');
                              }
                            }}
                            className={`px-3 py-1 text-sm rounded-full border ${
                              formData.contact_frequency === preset.value
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      {formData.contact_frequency !== undefined &&
                        !CONTACT_FREQUENCY_PRESETS.some(
                          (p) => p.value === formData.contact_frequency
                        ) && (
                          <Input
                            type="number"
                            value={customFrequency || formData.contact_frequency}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              setCustomFrequency(e.target.value);
                              if (!isNaN(val)) {
                                setFormData({ ...formData, contact_frequency: val });
                              }
                            }}
                            placeholder="Days"
                          />
                        )}
                    </div>
                  ) : (
                    <p className="text-gray-900">
                      {contact?.contact_frequency
                        ? `Every ${contact.contact_frequency} days`
                        : '—'}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Notes Section */}
            {!isNew && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>Notes & Journal</CardTitle>
                </CardHeader>
                <CardContent>
                  {/* Add Note Form */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <label className="block text-sm font-medium mb-2">Add Note</label>
                    <textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md mb-2 min-h-[80px]"
                      placeholder="Write a note..."
                    />
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={newNoteDate}
                        onChange={(e) => setNewNoteDate(e.target.value)}
                        className="max-w-[160px]"
                      />
                      <Button
                        size="sm"
                        onClick={() => addNoteMutation.mutate()}
                        disabled={!newNote.trim()}
                      >
                        Add Note
                      </Button>
                    </div>
                  </div>

                  {/* Notes Timeline */}
                  {notes && notes.length > 0 ? (
                    <div className="space-y-4">
                      {notes.map((note) => (
                        <div key={note.id} className="border-l-2 border-primary pl-4 py-2">
                          {editingNoteId === note.id ? (
                            <div>
                              <textarea
                                value={editingNoteContent}
                                onChange={(e) => setEditingNoteContent(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md mb-2 min-h-[80px]"
                              />
                              <div className="flex items-center gap-2">
                                <Input
                                  type="date"
                                  value={editingNoteDate}
                                  onChange={(e) => setEditingNoteDate(e.target.value)}
                                  className="max-w-[160px]"
                                />
                                <Button
                                  size="sm"
                                  onClick={() => updateNoteMutation.mutate(note.id)}
                                  disabled={!editingNoteContent.trim()}
                                >
                                  Save
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingNoteId(null);
                                    setEditingNoteContent('');
                                    setEditingNoteDate('');
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <div className="text-sm text-muted-foreground">
                                  {new Date(note.note_date).toLocaleDateString('en-US', {
                                    month: 'long',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })}
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-muted-foreground hover:text-foreground"
                                    onClick={() => {
                                      setEditingNoteId(note.id);
                                      setEditingNoteContent(note.content);
                                      setEditingNoteDate(note.note_date);
                                    }}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-muted-foreground hover:text-destructive"
                                    onClick={() => {
                                      if (confirm('Are you sure you want to delete this note?')) {
                                        deleteNoteMutation.mutate(note.id);
                                      }
                                    }}
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </div>
                              <p className="text-gray-900">{note.content}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No notes yet
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
