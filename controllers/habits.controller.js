import * as habitsService from '../services/habits.service.js';
import { getPublicRestDays } from '../services/holidays.client.js';

const FLASH_MESSAGES = {
  created: 'Habit created successfully.',
  updated: 'Habit updated successfully.',
  deleted: 'Habit deleted successfully.',
};

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export async function renderHome(req, res) {
  const stats = await habitsService.getSummaryStats();
  res.status(200).render('pages/home', {
    pageTitle: 'Home',
    stats,
  });
}

export function renderAbout(req, res) {
  res.status(200).render('pages/about', {
    pageTitle: 'About',
  });
}

export async function listHabits(req, res) {
  const result = await habitsService.listHabits(req.query, {
    defaultLimit: 6,
    maxLimit: 50,
  });

  const flashMessage = FLASH_MESSAGES[req.query.msg] || null;

  return res.status(200).render('habits/list', {
    pageTitle: 'Habits',
    habits: result.items,
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages,
    filters: result.filters,
    categories: habitsService.HABIT_CATEGORIES,
    sortFields: habitsService.ALLOWED_SORT_FIELDS,
    flashMessage,
  });
}

export function showNewForm(req, res) {
  res.status(200).render('habits/form', {
    pageTitle: 'New Habit',
    mode: 'create',
    habitId: null,
    values: {
      title: '',
      description: '',
      category: 'health',
      frequency: 'daily',
      status: 'active',
      targetPerWeek: 5,
      currentStreak: 0,
      bestStreak: 0,
      startDate: getTodayDateString(),
    },
    errors: {},
    formError: null,
    categories: habitsService.HABIT_CATEGORIES,
    frequencies: habitsService.HABIT_FREQUENCIES,
    statuses: habitsService.HABIT_STATUSES,
  });
}

export async function createHabit(req, res) {
  const created = await habitsService.createHabit(req.validatedBody);
  res.redirect(303, `/habits/${created.id}?msg=created`);
}

export async function showHabit(req, res) {
  const habit = await habitsService.getHabitByIdWithRelations(req.params.id);
  const flashMessage = FLASH_MESSAGES[req.query.msg] || null;

  let nextRestDay = null;
  try {
    const holidays = await getPublicRestDays({ country: 'KZ' });
    nextRestDay = holidays.nextRestDay;
  } catch {
    nextRestDay = null;
  }

  return res.status(200).render('habits/show', {
    pageTitle: habit.title,
    habit,
    nextRestDay,
    flashMessage,
  });
}

export function showEditForm(req, res) {
  res.status(200).render('habits/form', {
    pageTitle: `Edit: ${req.habit.title}`,
    mode: 'edit',
    habitId: req.habit.id,
    values: { ...req.habit },
    errors: {},
    formError: null,
    categories: habitsService.HABIT_CATEGORIES,
    frequencies: habitsService.HABIT_FREQUENCIES,
    statuses: habitsService.HABIT_STATUSES,
  });
}

export async function updateHabit(req, res) {
  const updated = await habitsService.updateHabit(req.habit.id, req.validatedBody);
  res.redirect(303, `/habits/${updated.id}?msg=updated`);
}

export async function deleteHabit(req, res) {
  await habitsService.deleteHabit(req.habit.id);
  res.redirect(303, '/habits?msg=deleted');
}
