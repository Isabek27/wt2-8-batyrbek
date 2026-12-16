import { calculateSleepCycles } from '../lib/calculator.js';
import { validateSleepInput, DEFAULT_FALL_ASLEEP_MIN } from '../lib/validate.js';
import { ValidationError } from '../lib/errors.js';

function isApiRequest(req) {
  return req.originalUrl === '/api' || req.originalUrl.startsWith('/api/');
}

export function handleCalculator(req, res) {
  const api = isApiRequest(req);
  const rawInput = req.method === 'POST' ? req.body : req.query;

  if (api) {
    const validation = validateSleepInput(rawInput);
    if (!validation.ok) {
      throw new ValidationError('Invalid sleep cycle calculator input.', validation.errors);
    }

    const result = calculateSleepCycles(validation.values);
    return res.status(200).json({
      input: validation.values,
      result,
      calculatedAt: new Date().toISOString(),
    });
  }

  const hasSubmission =
    req.method === 'POST' ||
    req.query.wakeUpTime !== undefined ||
    req.query.fallAsleepMin !== undefined;

  if (!hasSubmission) {
    return res.status(200).render('calculator', {
      pageTitle: 'Sleep Cycles Calculator',
      values: {
        wakeUpTime: '07:00',
        fallAsleepMin: String(DEFAULT_FALL_ASLEEP_MIN),
      },
      errors: {},
      result: null,
    });
  }

  const validation = validateSleepInput(rawInput);
  if (!validation.ok) {
    return res.status(400).render('calculator', {
      pageTitle: 'Sleep Cycles Calculator',
      values: validation.values,
      errors: validation.errors,
      result: null,
    });
  }

  const result = calculateSleepCycles(validation.values);
  return res.status(200).render('calculator', {
    pageTitle: 'Sleep Cycles Calculator',
    values: validation.values,
    errors: {},
    result,
  });
}
