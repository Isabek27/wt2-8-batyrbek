import * as habitsRepository from '../models/habits.repository.js';
import * as checkInsRepository from '../models/checkins.repository.js';
import * as reportsRepository from '../models/reports.repository.js';
import { NotFoundError, ValidationError } from '../lib/errors.js';

export const HABIT_CATEGORIES = ['health', 'fitness', 'mindfulness', 'learning', 'sleep', 'productivity'];
export const HABIT_FREQUENCIES = ['daily', 'weekdays', 'weekly'];
export const HABIT_STATUSES = ['active', 'paused', 'archived'];
export const ALLOWED_SORT_FIELDS = ['title', 'targetPerWeek', 'currentStreak', 'startDate', 'createdAt'];
export const ALLOWED_SORT_ORDERS = ['asc', 'desc'];

export const habitSchema = {
  title: { type: 'string', required: true, min: 2, max: 100 },
  description: { type: 'string', required: false, max: 500 },
  category: { type: 'enum', required: true, values: HABIT_CATEGORIES },
  frequency: { type: 'enum', required: true, values: HABIT_FREQUENCIES },
  status: { type: 'enum', required: true, values: HABIT_STATUSES },
  targetPerWeek: { type: 'integer', required: true, min: 1, max: 7 },
  currentStreak: { type: 'integer', required: true, min: 0, max: 3650 },
  bestStreak: { type: 'integer', required: true, min: 0, max: 3650 },
  startDate: { type: 'date', required: true },
};

export const checkInSchema = {
  checkInDate: { type: 'date', required: true },
  note: { type: 'string', required: false, max: 300 },
  moodScore: { type: 'integer', required: false, min: 1, max: 5 },
};

const POS_INT_RE = /^\d+$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoDate(value) {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function checkBusinessRules(data) {
  if (data.bestStreak < data.currentStreak) {
    throw new ValidationError(
      'Best streak cannot be less than current streak.',
      { bestStreak: 'Best streak must be greater than or equal to current streak.' },
      data
    );
  }
}

export async function listHabits(query = {}, { defaultLimit = 10, maxLimit = 50 } = {}) {
  const errors = {};
  const q = String(query.q ?? '').trim();
  const category = String(query.category ?? '').trim();
  const sort = String(query.sort ?? '').trim() || 'createdAt';
  const order = String(query.order ?? '').trim() || 'desc';
  const rawPage = String(query.page ?? '').trim();
  const rawLimit = String(query.limit ?? '').trim();

  if (category && !HABIT_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${HABIT_CATEGORIES.join(', ')}.`;
  }
  if (!ALLOWED_SORT_FIELDS.includes(sort)) {
    errors.sort = `Sort field must be one of: ${ALLOWED_SORT_FIELDS.join(', ')}.`;
  }
  if (!ALLOWED_SORT_ORDERS.includes(order)) {
    errors.order = `Sort order must be one of: ${ALLOWED_SORT_ORDERS.join(', ')}.`;
  }

  let page = 1;
  if (rawPage) {
    if (!POS_INT_RE.test(rawPage) || Number(rawPage) < 1) {
      errors.page = 'Page must be a positive integer.';
    } else {
      page = Number(rawPage);
    }
  }

  let limit = defaultLimit;
  if (rawLimit) {
    if (!POS_INT_RE.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > maxLimit) {
      errors.limit = `Limit must be an integer between 1 and ${maxLimit}.`;
    } else {
      limit = Number(rawLimit);
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid query parameters.', errors);
  }

  const { items, total } = await habitsRepository.findAll({
    q,
    category,
    sort,
    order,
    page,
    limit,
  });

  const totalPages = limit ? Math.max(1, Math.ceil(total / limit)) : 1;

  return {
    items,
    total,
    page,
    limit,
    totalPages,
    filters: { q, category, sort, order, page, limit },
  };
}

export async function getHabitById(id) {
  const habit = await habitsRepository.findById(id);
  if (!habit) {
    throw new NotFoundError(`Habit with id "${id}" was not found.`);
  }
  return habit;
}

export async function getHabitByIdWithRelations(id) {
  const habit = await habitsRepository.findByIdWithRelations(id);
  if (!habit) {
    throw new NotFoundError(`Habit with id "${id}" was not found.`);
  }
  return habit;
}

export async function createHabit(data) {
  checkBusinessRules(data);
  return habitsRepository.create({
    ...data,
    description: data.description || '',
  });
}

export async function updateHabit(id, data) {
  await getHabitById(id);
  checkBusinessRules(data);
  const updated = await habitsRepository.update(id, {
    ...data,
    description: data.description || '',
  });
  if (!updated) {
    throw new NotFoundError(`Habit with id "${id}" was not found.`);
  }
  return updated;
}

export async function deleteHabit(id) {
  const deleted = await habitsRepository.remove(id);
  if (!deleted) {
    throw new NotFoundError(`Habit with id "${id}" was not found.`);
  }
}

export async function listCheckIns(habitId) {
  await getHabitById(habitId);
  return checkInsRepository.findByHabitId(habitId);
}

export async function createCheckIn(habitId, data) {
  return checkInsRepository.createWithStreakUpdate(habitId, data);
}

export async function getSummaryReport(query = {}) {
  const errors = {};
  const from = String(query.from ?? '').trim() || null;
  const to = String(query.to ?? '').trim() || null;

  if (from && !isValidIsoDate(from)) {
    errors.from = 'from must be a valid date in YYYY-MM-DD format.';
  }
  if (to && !isValidIsoDate(to)) {
    errors.to = 'to must be a valid date in YYYY-MM-DD format.';
  }
  if (from && to && !errors.from && !errors.to && from > to) {
    errors.to = 'to date must be on or after from date.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid report filter parameters.', errors);
  }

  const rows = await reportsRepository.getHabitSummaryReport({ from, to });
  return {
    filters: { from, to },
    rows,
  };
}

export async function getSummaryStats() {
  return habitsRepository.getSummaryStats();
}
