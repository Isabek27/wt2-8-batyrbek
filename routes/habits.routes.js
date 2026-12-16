import { Router } from 'express';
import {
  listHabits,
  showNewForm,
  createHabit,
  showHabit,
  showEditForm,
  updateHabit,
  deleteHabit,
} from '../controllers/habits.controller.js';
import { validate } from '../middlewares/validate.js';
import { loadHabit } from '../middlewares/load-habit.js';
import { habitSchema } from '../services/habits.service.js';

const router = Router();

function setCreateFormContext(_req, res, next) {
  res.locals.formContext = { mode: 'create', habitId: null };
  next();
}

function setEditFormContext(req, res, next) {
  res.locals.formContext = { mode: 'edit', habitId: req.habit.id };
  next();
}

router.get('/', listHabits);
router.get('/new', showNewForm);
router.post('/', setCreateFormContext, validate(habitSchema), createHabit);
router.get('/:id', loadHabit, showHabit);
router.get('/:id/edit', loadHabit, showEditForm);
router.post('/:id', loadHabit, setEditFormContext, validate(habitSchema), updateHabit);
router.post('/:id/delete', loadHabit, deleteHabit);

export default router;
