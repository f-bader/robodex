import { Router } from 'express';
import { TagController, AttributeController, NoteController, EventController, DashboardController, RecycleBinController } from '../controllers/feature.controllers';
import { PhotoController } from '../controllers/photo.controller';
import { authenticateRequest } from '../middleware/auth';

// Tags routes
export const tagRoutes = Router();
tagRoutes.use(authenticateRequest);
tagRoutes.get('/', TagController.getTags);
tagRoutes.post('/', TagController.createTag);
tagRoutes.put('/:id', TagController.updateTag);
tagRoutes.delete('/:id', TagController.deleteTag);

// Attributes routes
export const attributeRoutes = Router();
attributeRoutes.use(authenticateRequest);
attributeRoutes.get('/', AttributeController.getAttributes);
attributeRoutes.post('/', AttributeController.createAttribute);
attributeRoutes.put('/:id', AttributeController.updateAttribute);
attributeRoutes.delete('/:id', AttributeController.deleteAttribute);

// Notes routes (nested under contacts)
export const noteRoutes = Router();
noteRoutes.use(authenticateRequest);
noteRoutes.get('/:id/notes', NoteController.getNotes);
noteRoutes.post('/:id/notes', NoteController.createNote);
noteRoutes.put('/:id/notes/:noteId', NoteController.updateNote);
noteRoutes.delete('/:id/notes/:noteId', NoteController.deleteNote);

// Contact tags/attributes routes
export const contactRelationRoutes = Router();
contactRelationRoutes.use(authenticateRequest);
contactRelationRoutes.post('/:id/tags', TagController.addTagToContact);
contactRelationRoutes.delete('/:id/tags/:tagId', TagController.removeTagFromContact);
contactRelationRoutes.post('/:id/attributes', AttributeController.addAttributeToContact);
contactRelationRoutes.delete('/:id/attributes/:attributeId', AttributeController.removeAttributeFromContact);
contactRelationRoutes.get('/:id/events', EventController.getContactEvents);

// Photo routes
export const photoRoutes = Router();
photoRoutes.use(authenticateRequest);
photoRoutes.post('/:id/photo', PhotoController.upload.single('photo'), PhotoController.uploadPhoto);
photoRoutes.delete('/:id/photo', PhotoController.deletePhoto);

// Events routes
export const eventRoutes = Router();
eventRoutes.use(authenticateRequest);
eventRoutes.get('/', EventController.getEvents);
eventRoutes.get('/:id', EventController.getEvent);
eventRoutes.post('/', EventController.createEvent);
eventRoutes.put('/:id', EventController.updateEvent);
eventRoutes.delete('/:id', EventController.deleteEvent);
eventRoutes.post('/:id/contacts', EventController.linkContact);
eventRoutes.put('/:id/contacts/:contactEventId', EventController.updateContactRole);
eventRoutes.delete('/:id/contacts/:contactEventId', EventController.unlinkContact);

// Dashboard routes
export const dashboardRoutes = Router();
dashboardRoutes.use(authenticateRequest);
dashboardRoutes.get('/', DashboardController.getDashboard);

// Recycle bin routes
export const recycleBinRoutes = Router();
recycleBinRoutes.use(authenticateRequest);
recycleBinRoutes.get('/', RecycleBinController.getDeletedContacts);
recycleBinRoutes.post('/:id/restore', RecycleBinController.restoreContact);
recycleBinRoutes.delete('/:id', RecycleBinController.permanentlyDelete);
