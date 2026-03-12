import apiClient from '../api-client';
import type {
  Tag,
  PersonalAttribute,
  Note,
  Event,
  CreateNoteRequest,
  UpdateNoteRequest,
  CreateEventRequest,
  UpdateEventRequest,
  LinkContactToEventRequest,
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
    await apiClient.post(`/tags/${tagId}/contacts/${contactId}`);
  },

  unlinkFromContact: async (tagId: string, contactId: string): Promise<void> => {
    await apiClient.delete(`/tags/${tagId}/contacts/${contactId}`);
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
    await apiClient.post(`/attributes/${attributeId}/contacts/${contactId}`);
  },

  unlinkFromContact: async (attributeId: string, contactId: string): Promise<void> => {
    await apiClient.delete(`/attributes/${attributeId}/contacts/${contactId}`);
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
  getAll: async (): Promise<Event[]> => {
    const { data } = await apiClient.get('/events');
    return data;
  },

  getById: async (id: string): Promise<Event> => {
    const { data } = await apiClient.get(`/events/${id}`);
    return data;
  },

  create: async (event: CreateEventRequest): Promise<Event> => {
    const { data } = await apiClient.post('/events', event);
    return data;
  },

  update: async (id: string, event: UpdateEventRequest): Promise<Event> => {
    const { data } = await apiClient.put(`/events/${id}`, event);
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/events/${id}`);
  },

  linkContact: async (eventId: string, request: LinkContactToEventRequest): Promise<void> => {
    await apiClient.post(`/events/${eventId}/contacts`, request);
  },

  unlinkContact: async (eventId: string, contactId: string): Promise<void> => {
    await apiClient.delete(`/events/${eventId}/contacts/${contactId}`);
  },
};
