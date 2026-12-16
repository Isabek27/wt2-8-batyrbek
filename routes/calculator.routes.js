import { Router } from 'express';
import { handleCalculator } from '../controllers/calculator.controller.js';

const router = Router();

router.get('/', handleCalculator);
router.post('/', handleCalculator);

export default router;
