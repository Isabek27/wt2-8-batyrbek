import { Router } from 'express';
import { renderHome, renderAbout } from '../controllers/habits.controller.js';

const router = Router();

router.get('/', renderHome);
router.get('/about', renderAbout);

export default router;
