import { Router } from 'express';
import {
  apiListHabits,
  apiGetHabit,
  apiCreateHabit,
  apiUpdateHabit,
  apiDeleteHabit,
  apiListCheckIns,
  apiCreateCheckIn,
  apiSummaryReport,
  apiExternalHolidays,
} from '../controllers/api.controller.js';
import { handleCalculator } from '../controllers/calculator.controller.js';
import { validate } from '../middlewares/validate.js';
import { habitSchema, checkInSchema } from '../services/habits.service.js';

const router = Router();

// Core Habits JSON CRUD
router.get('/habits', apiListHabits);
router.get('/habits/:id', apiGetHabit);
router.post('/habits', validate(habitSchema), apiCreateHabit);
router.put('/habits/:id', validate(habitSchema), apiUpdateHabit);
router.delete('/habits/:id', apiDeleteHabit);

// Related check-ins (1:N + Transaction on POST)
router.get('/habits/:id/check-ins', apiListCheckIns);
router.post('/habits/:id/check-ins', validate(checkInSchema), apiCreateCheckIn);

// Report (JOIN + GROUP BY + Aggregates)
router.get('/reports/summary', apiSummaryReport);

// External API (Nager.Date public holidays as KZ rest days)
router.get('/external/holidays', apiExternalHolidays);

// Reused A1/A2 sleep cycles calculator API
router.get('/calculate', handleCalculator);

export default router;
