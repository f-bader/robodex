import { Router } from 'express';
import { ContactController } from '../controllers/contact.controller';
import { authenticateRequest } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticateRequest);

router.get('/', ContactController.getContacts);
router.get('/search', ContactController.searchContacts);
router.get('/companies', ContactController.getCompanies);
router.post('/import', ContactController.importContacts);
router.get('/:id', ContactController.getContact);
router.post('/', ContactController.createContact);
router.put('/:id', ContactController.updateContact);
router.delete('/:id', ContactController.deleteContact);

export default router;
