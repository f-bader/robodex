import { Router } from 'express';
import { ContactController } from '../controllers/contact.controller';
import { authenticateRequest } from '../middleware/auth';
import { importLimiter } from '../middleware/rate-limit';
import { validateRequest } from '../middleware/errors';
import * as v from '../utils/validators';

const router = Router();

// All routes require authentication
router.use(authenticateRequest);

router.get('/', ContactController.getContacts);
router.get('/search', v.searchContacts, validateRequest, ContactController.searchContacts);
router.get('/companies', ContactController.getCompanies);
router.post('/import', importLimiter, v.importContacts, validateRequest, ContactController.importContacts);
router.get('/:id', ContactController.getContact);
router.post('/', v.createContact, validateRequest, ContactController.createContact);
router.put('/:id', v.updateContact, validateRequest, ContactController.updateContact);
router.delete('/:id', ContactController.deleteContact);

export default router;
