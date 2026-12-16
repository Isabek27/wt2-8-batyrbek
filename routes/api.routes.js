import { Router } from 'express';
import { listHabits, showHabit } from '../controllers/habits.controller.js';
import { handleCalculator } from '../controllers/calculator.controller.js';
import { loadHabit } from '../middlewares/load-habit.js';

const router = Router();

router.get('/habits', listHabits);
router.get('/habits/:id', loadHabit, showHabit);
router.get('/calculate', handleCalculator);

export default router;
