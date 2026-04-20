import apiClient from '../api-client';
import type {
  Tag,
  PersonalAttribute,
  Note,
  EventWithContacts,
  EventWithRole,
  CreateNoteRequest,
  UpdateNoteRequest,
  CreateEventRequest,
  UpdateEventRequest,
  LinkContactToEventRequest,
  ContactSummaryResponse,
  GenerateSummaryResponse,
  EnrichEventsRequest,
  EnrichEventsResponse,
  BulkCreateEventsRequest,
  BulkCreateEventsResponse,
  SuggestContactsResponse,
  WhereMyMvpsConference,
  SearchWhereMyMvpsConferencesResponse,
  WhereMyMvpsImportPreviewResponse,
  ImportWhereMyMvpsRequest,
  ImportWhereMyMvpsResponse,
} from '@robodex/shared';

// Tags API
export const tagApi = {
  getAll: async (): Promise<Tag[]> => {
    const { data } = await apiClient.get('/tags');
    return data;
  },

  create: async (name: string): Promise<Tag> => {
    const { data } = await apiClient.post('/tags', { name });
    return data;
  },

  update: async (id: string, name: string): Promise<Tag> => {
    const { data } = await apiClient.put(`/tags/${id}`, { name });
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/tags/${id}`);
  },

  linkToContact: async (tagId: string, contactId: string): Promise<void> => {
    await apiClient.post(`/contacts/${contactId}/tags`, { tag_id: parseInt(tagId) });
  },

  unlinkFromContact: async (tagId: string, contactId: string): Promise<void> => {
    await apiClient.delete(`/contacts/${contactId}/tags/${tagId}`);
  },
};

// Personal Attributes API
export const attributeApi = {
  getAll: async (): Promise<PersonalAttribute[]> => {
    const { data } = await apiClient.get('/attributes');
    return data;
  },

  create: async (name: string): Promise<PersonalAttribute> => {
    const { data } = await apiClient.post('/attributes', { name });
    return data;
  },

  update: async (id: string, name: string): Promise<PersonalAttribute> => {
    const { data } = await apiClient.put(`/attributes/${id}`, { name });
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/attributes/${id}`);
  },

  linkToContact: async (attributeId: string, contactId: string): Promise<void> => {
    await apiClient.post(`/contacts/${contactId}/attributes`, { attribute_id: parseInt(attributeId) });
  },

  unlinkFromContact: async (attributeId: string, contactId: string): Promise<void> => {
    await apiClient.delete(`/contacts/${contactId}/attributes/${attributeId}`);
  },
};

// Notes API
export const noteApi = {
  getByContact: async (contactId: string): Promise<Note[]> => {
    const { data } = await apiClient.get(`/contacts/${contactId}/notes`);
    return data;
  },

  create: async (contactId: string, note: CreateNoteRequest): Promise<Note> => {
    const { data } = await apiClient.post(`/contacts/${contactId}/notes`, note);
    return data;
  },

  update: async (contactId: string, noteId: string, note: UpdateNoteRequest): Promise<Note> => {
    const { data } = await apiClient.put(`/contacts/${contactId}/notes/${noteId}`, note);
    return data;
  },

  delete: async (contactId: string, noteId: string): Promise<void> => {
    await apiClient.delete(`/contacts/${contactId}/notes/${noteId}`);
  },
};

// Events API
export const eventApi = {
  getAll: async (): Promise<EventWithContacts[]> => {
    const { data } = await apiClient.get('/events');
    return data;
  },

  getById: async (id: string): Promise<EventWithContacts> => {
    const { data } = await apiClient.get(`/events/${id}`);
    return data.event;
  },

  create: async (event: CreateEventRequest): Promise<EventWithContacts> => {
    const { data } = await apiClient.post('/events', event);
    return data.event;
  },

  update: async (id: string, event: UpdateEventRequest): Promise<EventWithContacts> => {
    const { data } = await apiClient.put(`/events/${id}`, event);
    return data.event;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/events/${id}`);
  },

  copy: async (id: string): Promise<EventWithContacts> => {
    const { data } = await apiClient.post(`/events/${id}/copy`);
    return data.event;
  },

  linkContact: async (eventId: string, request: LinkContactToEventRequest): Promise<void> => {
    await apiClient.post(`/events/${eventId}/contacts`, request);
  },

  unlinkContact: async (eventId: string, contactEventId: string): Promise<void> => {
    await apiClient.delete(`/events/${eventId}/contacts/${contactEventId}`);
  },

  updateContactRole: async (eventId: string, contactEventId: string, role: string): Promise<void> => {
    await apiClient.put(`/events/${eventId}/contacts/${contactEventId}`, { role });
  },

  getContactEvents: async (contactId: string): Promise<EventWithRole[]> => {
    const { data } = await apiClient.get(`/contacts/${contactId}/events`);
    return data;
  },

  enrich: async (request: EnrichEventsRequest): Promise<EnrichEventsResponse> => {
    const { data } = await apiClient.post('/events/enrich', request);
    return data;
  },

  bulkCreate: async (request: BulkCreateEventsRequest): Promise<BulkCreateEventsResponse> => {
    const { data } = await apiClient.post('/events/bulk', request);
    return data;
  },

  searchWhereMyMvps: async (query: string): Promise<WhereMyMvpsConference[]> => {
    const { data } = await apiClient.get<SearchWhereMyMvpsConferencesResponse>('/events/external/search', {
      params: { q: query },
    });
    return data.conferences;
  },

  previewWhereMyMvpsImport: async (): Promise<WhereMyMvpsImportPreviewResponse> => {
    const { data } = await apiClient.get('/events/import-wheremymvps/preview');
    return data;
  },

  importWhereMyMvps: async (request?: ImportWhereMyMvpsRequest): Promise<ImportWhereMyMvpsResponse> => {
    const { data } = await apiClient.post('/events/import-wheremymvps', request || {});
    return data;
  },

  suggestContacts: async (eventId: string): Promise<SuggestContactsResponse> => {
    const { data } = await apiClient.post(`/events/${eventId}/suggest-contacts`);
    return data;
  },
};

// Summary API
export const summaryApi = {
  get: async (contactId: string): Promise<ContactSummaryResponse> => {
    const { data } = await apiClient.get(`/contacts/${contactId}/summary`);
    return data;
  },

  generate: async (contactId: string): Promise<GenerateSummaryResponse> => {
    const { data } = await apiClient.post(`/contacts/${contactId}/summary`);
    return data;
  },
};
