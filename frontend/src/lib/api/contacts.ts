import apiClient from '../api-client';
import type {
  ContactWithRelations,
  ContactResponse,
  CreateContactRequest,
  UpdateContactRequest,
  SearchContactsResponse,
  ImportContactsRequest,
  ImportContactsResponse,
} from '@robodex/shared';

export const contactApi = {
  // Get all contacts
  getAll: async (): Promise<ContactWithRelations[]> => {
    const { data } = await apiClient.get('/contacts');
    return data.contacts;
  },

  // Search contacts
  search: async (query: string): Promise<SearchContactsResponse> => {
    const { data } = await apiClient.get('/contacts/search', { params: { q: query } });
    return data;
  },

  // Get single contact
  getById: async (id: string): Promise<ContactWithRelations> => {
    const { data } = await apiClient.get(`/contacts/${id}`);
    return data;
  },

  // Create contact (returns wrapped response with auto_linked_events)
  create: async (contact: CreateContactRequest): Promise<ContactResponse> => {
    const { data } = await apiClient.post('/contacts', contact);
    return data;
  },

  // Update contact
  update: async (id: string, contact: UpdateContactRequest): Promise<ContactWithRelations> => {
    const { data } = await apiClient.put(`/contacts/${id}`, contact);
    return data;
  },

  // Delete contact (soft delete)
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/contacts/${id}`);
  },

  // Upload photo
  uploadPhoto: async (id: string, file: File): Promise<{ photoUrl: string }> => {
    const formData = new FormData();
    formData.append('photo', file);
    const { data } = await apiClient.post(`/contacts/${id}/photo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  // Delete photo
  deletePhoto: async (id: string): Promise<void> => {
    await apiClient.delete(`/contacts/${id}/photo`);
  },

  // Get distinct company names for autocomplete
  getCompanies: async (): Promise<string[]> => {
    const { data } = await apiClient.get('/contacts/companies');
    return data;
  },

  // Import contacts from parsed CSV data
  importContacts: async (request: ImportContactsRequest): Promise<ImportContactsResponse> => {
    const { data } = await apiClient.post('/contacts/import', request);
    return data;
  },
};
