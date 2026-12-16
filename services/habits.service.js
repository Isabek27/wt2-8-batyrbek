import crypto from 'node:crypto';
import * as habitsRepository from '../models/habits.repository.js';
import { ConflictError, NotFoundError, ValidationError } from '../lib/errors.js';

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

const POS_INT_RE = /^\d+$/;

function checkBusinessRules(data, allHabits, currentId = null) {
  const normalizedTitle = data.title.trim().toLowerCase();
  const duplicate = allHabits.find(
    (h) => h.id !== currentId && h.title.trim().toLowerCase() === normalizedTitle
  );

  if (duplicate) {
    throw new ConflictError(
      `A habit titled "${data.title.trim()}" already exists.`,
      { title: `A habit titled "${data.title.trim()}" already exists. Please choose a unique title.` },
      data
    );
  }

  if (data.bestStreak < data.currentStreak) {
    throw new ValidationError(
      'Best streak cannot be less than current streak.',
      { bestStreak: 'Best streak must be greater than or equal to current streak.' },
      data
    );
  }
}

export async function listHabits(query = {}, { defaultLimit = null } = {}) {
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
    if (!POS_INT_RE.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 100) {
      errors.limit = 'Limit must be an integer between 1 and 100.';
    } else {
      limit = Number(rawLimit);
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid query parameters.', errors);
  }

  let habits = await habitsRepository.findAll();

  if (q) {
    const qLower = q.toLowerCase();
    habits = habits.filter(
      (h) => h.title.toLowerCase().includes(qLower) || (h.description || '').toLowerCase().includes(qLower)
    );
  }

  if (category) {
    habits = habits.filter((h) => h.category === category);
  }

  const dir = order === 'asc' ? 1 : -1;
  habits.sort((a, b) => {
    if (typeof a[sort] === 'number') return (a[sort] - b[sort]) * dir;
    return String(a[sort]).localeCompare(String(b[sort]), undefined, { sensitivity: 'base' }) * dir;
  });

  const total = habits.length;
  const totalPages = limit ? Math.max(1, Math.ceil(total / limit)) : 1;
  const items = limit ? habits.slice((page - 1) * limit, page * limit) : habits;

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

export async function createHabit(data) {
  const allHabits = await habitsRepository.findAll();
  checkBusinessRules(data, allHabits);

  const now = new Date().toISOString();
  const habit = {
    id: crypto.randomUUID(),
    ...data,
    description: data.description || '',
    createdAt: now,
    updatedAt: now,
  };

  return habitsRepository.create(habit);
}

export async function updateHabit(id, data) {
  const existing = await getHabitById(id);
  const allHabits = await habitsRepository.findAll();
  checkBusinessRules(data, allHabits, id);

  const updated = {
    ...existing,
    ...data,
    description: data.description || '',
    updatedAt: new Date().toISOString(),
  };

  return habitsRepository.update(id, updated);
}

export async function deleteHabit(id) {
  await getHabitById(id);
  await habitsRepository.remove(id);
}

export async function getSummaryStats() {
  const habits = await habitsRepository.findAll();
  return {
    total: habits.length,
    activeCount: habits.filter((h) => h.status === 'active').length,
    longestStreak: habits.reduce((max, h) => Math.max(max, h.bestStreak || 0), 0),
    categoriesCount: new Set(habits.map((h) => h.category)).size,
  };
}
