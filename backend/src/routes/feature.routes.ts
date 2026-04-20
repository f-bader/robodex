import { Router } from 'express';
import { TagController, AttributeController, NoteController, EventController, DashboardController, RecycleBinController, SummaryController, InsightController, NetworkController } from '../controllers/feature.controllers';
import { PhotoController } from '../controllers/photo.controller';
import { authenticateRequest } from '../middleware/auth';
import { aiLimiter, importLimiter, photoUploadLimiter } from '../middleware/rate-limit';
import { validateRequest } from '../middleware/errors';
import * as v from '../utils/validators';

// Tags routes
export const tagRoutes = Router();
tagRoutes.use(authenticateRequest);
tagRoutes.get('/', TagController.getTags);
tagRoutes.post('/', v.createTag, validateRequest, TagController.createTag);
tagRoutes.put('/:id', v.updateTag, validateRequest, TagController.updateTag);
tagRoutes.delete('/:id', TagController.deleteTag);

// Attributes routes
export const attributeRoutes = Router();
attributeRoutes.use(authenticateRequest);
attributeRoutes.get('/', AttributeController.getAttributes);
attributeRoutes.post('/', v.createAttribute, validateRequest, AttributeController.createAttribute);
attributeRoutes.put('/:id', v.updateAttribute, validateRequest, AttributeController.updateAttribute);
attributeRoutes.delete('/:id', AttributeController.deleteAttribute);

// Notes routes (nested under contacts)
export const noteRoutes = Router();
noteRoutes.use(authenticateRequest);
noteRoutes.get('/:id/notes', NoteController.getNotes);
noteRoutes.post('/:id/notes', v.createNote, validateRequest, NoteController.createNote);
noteRoutes.put('/:id/notes/:noteId', v.updateNote, validateRequest, NoteController.updateNote);
noteRoutes.delete('/:id/notes/:noteId', NoteController.deleteNote);

// Contact tags/attributes routes
export const contactRelationRoutes = Router();
contactRelationRoutes.use(authenticateRequest);
contactRelationRoutes.post('/:id/tags', v.addTagToContact, validateRequest, TagController.addTagToContact);
contactRelationRoutes.delete('/:id/tags/:tagId', TagController.removeTagFromContact);
contactRelationRoutes.post('/:id/attributes', v.addAttributeToContact, validateRequest, AttributeController.addAttributeToContact);
contactRelationRoutes.delete('/:id/attributes/:attributeId', AttributeController.removeAttributeFromContact);
contactRelationRoutes.get('/:id/events', EventController.getContactEvents);
contactRelationRoutes.get('/:id/summary', SummaryController.getSummary);
contactRelationRoutes.post('/:id/summary', aiLimiter, SummaryController.generateSummary);

// Photo routes
export const photoRoutes = Router();
photoRoutes.use(authenticateRequest);
photoRoutes.post('/:id/photo', photoUploadLimiter, PhotoController.upload.single('photo'), PhotoController.uploadPhoto);
photoRoutes.delete('/:id/photo', PhotoController.deletePhoto);

// Events routes
export const eventRoutes = Router();
eventRoutes.use(authenticateRequest);
eventRoutes.get('/', EventController.getEvents);
eventRoutes.post('/', v.createEvent, validateRequest, EventController.createEvent);
eventRoutes.post('/enrich', aiLimiter, v.enrichEvents, validateRequest, EventController.enrichEvents);
eventRoutes.post('/bulk', v.bulkCreateEvents, validateRequest, EventController.bulkCreate);
eventRoutes.get('/external/search', v.searchWhereMyMvpsConferences, validateRequest, EventController.searchWhereMyMvps);
eventRoutes.get('/import-wheremymvps/preview', EventController.previewWhereMyMvpsImport);
eventRoutes.post('/import-wheremymvps', importLimiter, v.importWhereMyMvpsConferences, validateRequest, EventController.importWhereMyMvps);
eventRoutes.get('/:id', EventController.getEvent);
eventRoutes.post('/:id/copy', EventController.copyEvent);
eventRoutes.put('/:id', v.updateEvent, validateRequest, EventController.updateEvent);
eventRoutes.delete('/:id', EventController.deleteEvent);
eventRoutes.post('/:id/contacts', v.linkContact, validateRequest, EventController.linkContact);
eventRoutes.put('/:id/contacts/:contactEventId', v.updateContactRole, validateRequest, EventController.updateContactRole);
eventRoutes.delete('/:id/contacts/:contactEventId', EventController.unlinkContact);
eventRoutes.post('/:id/suggest-contacts', aiLimiter, EventController.suggestContacts);

// Dashboard routes
export const dashboardRoutes = Router();
dashboardRoutes.use(authenticateRequest);
dashboardRoutes.get('/', DashboardController.getDashboard);
dashboardRoutes.post('/fun-facts', aiLimiter, DashboardController.getFunFacts);

// Network routes
export const networkRoutes = Router();
networkRoutes.use(authenticateRequest);
networkRoutes.get('/', NetworkController.getGraph);

// Recycle bin routes
export const recycleBinRoutes = Router();
recycleBinRoutes.use(authenticateRequest);
recycleBinRoutes.get('/', RecycleBinController.getDeletedContacts);
recycleBinRoutes.post('/:id/restore', RecycleBinController.restoreContact);
recycleBinRoutes.delete('/:id', RecycleBinController.permanentlyDelete);

// Insight routes
export const insightRoutes = Router();
insightRoutes.use(authenticateRequest);
insightRoutes.get('/summaries', InsightController.getSummaries);
insightRoutes.post('/summaries/:period', aiLimiter, InsightController.regenerateSummary);
