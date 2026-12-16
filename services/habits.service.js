import crypto from 'node:crypto';
import * as habitsRepository from '../models/habits.repository.js';
import { ConflictError, NotFoundError, ValidationError } from '../lib/errors.js';

export const HABIT_CATEGORIES = [
  'health',
  'fitness',
  'mindfulness',
  'learning',
  'sleep',
  'productivity',
];

export const HABIT_FREQUENCIES = ['daily', 'weekdays', 'weekly'];

export const HABIT_STATUSES = ['active', 'paused', 'archived'];

export const ALLOWED_SORT_FIELDS = [
  'title',
  'targetPerWeek',
  'currentStreak',
  'startDate',
  'createdAt',
];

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

const POSITIVE_INT_REGEX = /^\d+$/;

function normalizeTitle(title) {
  return String(title).trim().toLowerCase();
}

function validateDomainRules(data, existingHabits, currentId = null) {
  const duplicate = existingHabits.find(
    (habit) => habit.id !== currentId && normalizeTitle(habit.title) === normalizeTitle(data.title)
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

  const q = query.q == null ? '' : String(query.q).trim();
  const category = query.category == null ? '' : String(query.category).trim();
  const sort = query.sort == null || String(query.sort).trim() === '' ? 'createdAt' : String(query.sort).trim();
  const order = query.order == null || String(query.order).trim() === '' ? 'desc' : String(query.order).trim();

  if (category !== '' && !HABIT_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${HABIT_CATEGORIES.join(', ')}.`;
  }

  if (!ALLOWED_SORT_FIELDS.includes(sort)) {
    errors.sort = `Sort field must be one of: ${ALLOWED_SORT_FIELDS.join(', ')}.`;
  }

  if (!ALLOWED_SORT_ORDERS.includes(order)) {
    errors.order = `Sort order must be one of: ${ALLOWED_SORT_ORDERS.join(', ')}.`;
  }

  const rawPage = query.page == null ? '' : String(query.page).trim();
  const rawLimit = query.limit == null ? '' : String(query.limit).trim();

  let page = 1;
  if (rawPage !== '') {
    if (!POSITIVE_INT_REGEX.test(rawPage) || Number(rawPage) < 1) {
      errors.page = 'Page must be a positive integer (>= 1).';
    } else {
      page = Number(rawPage);
    }
  }

  let limit = defaultLimit;
  if (rawLimit !== '') {
    if (!POSITIVE_INT_REGEX.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 100) {
      errors.limit = 'Limit must be an integer between 1 and 100.';
    } else {
      limit = Number(rawLimit);
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid query parameters.', errors);
  }

  let habits = await habitsRepository.findAll();

  if (q !== '') {
    const qLower = q.toLowerCase();
    habits = habits.filter(
      (habit) =>
        habit.title.toLowerCase().includes(qLower) ||
        (habit.description && habit.description.toLowerCase().includes(qLower))
    );
  }

  if (category !== '') {
    habits = habits.filter((habit) => habit.category === category);
  }

  const direction = order === 'asc' ? 1 : -1;
  habits = [...habits].sort((a, b) => {
    const valA = a[sort];
    const valB = b[sort];

    if (typeof valA === 'number' && typeof valB === 'number') {
      return (valA - valB) * direction;
    }
    return String(valA).localeCompare(String(valB), undefined, { sensitivity: 'base' }) * direction;
  });

  const total = habits.length;
  let items = habits;
  let totalPages = 1;

  if (limit !== null) {
    totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    items = habits.slice(offset, offset + limit);
  }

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
  const existingHabits = await habitsRepository.findAll();
  validateDomainRules(data, existingHabits, null);

  const now = new Date().toISOString();
  const habit = {
    id: crypto.randomUUID(),
    title: data.title,
    description: data.description ?? '',
    category: data.category,
    frequency: data.frequency,
    status: data.status,
    targetPerWeek: data.targetPerWeek,
    currentStreak: data.currentStreak,
    bestStreak: data.bestStreak,
    startDate: data.startDate,
    createdAt: now,
    updatedAt: now,
  };

  return habitsRepository.create(habit);
}

export async function updateHabit(id, data) {
  const existing = await getHabitById(id);
  const existingHabits = await habitsRepository.findAll();
  validateDomainRules(data, existingHabits, id);

  const updated = {
    ...existing,
    title: data.title,
    description: data.description ?? '',
    category: data.category,
    frequency: data.frequency,
    status: data.status,
    targetPerWeek: data.targetPerWeek,
    currentStreak: data.currentStreak,
    bestStreak: data.bestStreak,
    startDate: data.startDate,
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
  const activeCount = habits.filter((h) => h.status === 'active').length;
  const longestStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak || 0), 0);
  const categories = new Set(habits.map((h) => h.category));

  return {
    total: habits.length,
    activeCount,
    longestStreak,
    categoriesCount: categories.size,
  };
}
