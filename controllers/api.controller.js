import * as habitsService from '../services/habits.service.js';
import { getPublicRestDays } from '../services/holidays.client.js';

export async function apiListHabits(req, res) {
  const result = await habitsService.listHabits(req.query, {
    defaultLimit: 10,
    maxLimit: 50,
  });

  return res.status(200).json({
    data: result.items,
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.total,
    },
  });
}

export async function apiGetHabit(req, res) {
  const habit = await habitsService.getHabitByIdWithRelations(req.params.id);

  // Enrichment on read: ?include=external attaches KZ rest days summary
  if (String(req.query.include || '').toLowerCase() === 'external') {
    const restDayInfo = await getPublicRestDays({
      country: req.query.country || 'KZ',
      year: req.query.year || new Date().getUTCFullYear(),
    });
    return res.status(200).json({
      ...habit,
      externalRestDays: {
        country: restDayInfo.country,
        year: restDayInfo.year,
        totalRestDays: restDayInfo.totalRestDays,
        nextRestDay: restDayInfo.nextRestDay,
        cached: restDayInfo.cached,
      },
    });
  }

  return res.status(200).json(habit);
}

export async function apiCreateHabit(req, res) {
  const created = await habitsService.createHabit(req.validatedBody);
  res.setHeader('Location', `/api/habits/${created.id}`);
  return res.status(201).json(created);
}

export async function apiUpdateHabit(req, res) {
  const updated = await habitsService.updateHabit(req.params.id, req.validatedBody);
  return res.status(200).json(updated);
}

export async function apiDeleteHabit(req, res) {
  await habitsService.deleteHabit(req.params.id);
  return res.status(204).end();
}

export async function apiListCheckIns(req, res) {
  const checkIns = await habitsService.listCheckIns(req.params.id);
  return res.status(200).json(checkIns);
}

export async function apiCreateCheckIn(req, res) {
  const result = await habitsService.createCheckIn(req.params.id, req.validatedBody);
  return res.status(201).json(result);
}

export async function apiSummaryReport(req, res) {
  const report = await habitsService.getSummaryReport(req.query);
  return res.status(200).json(report);
}

export async function apiExternalHolidays(req, res) {
  const payload = await getPublicRestDays({
    year: req.query.year,
    country: req.query.country || req.query.q,
  });
  return res.status(200).json(payload);
}
