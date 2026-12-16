import * as habitsService from '../services/habits.service.js';

export async function loadHabit(req, res, next) {
  const habit = await habitsService.getHabitById(req.params.id);
  req.habit = habit;
  res.locals.habit = habit;
  next();
}
