import {
  HABIT_CATEGORIES,
  HABIT_FREQUENCIES,
  HABIT_STATUSES,
} from '../services/habits.service.js';

const ERROR_STATUS_MAP = {
  VALIDATION_ERROR: { status: 400, errorName: 'ValidationError' },
  NOT_FOUND: { status: 404, errorName: 'NotFound' },
  CONFLICT: { status: 409, errorName: 'Conflict' },
};

function isApiRequest(req) {
  return req.originalUrl === '/api' || req.originalUrl.startsWith('/api/');
}

export function errorHandler(err, req, res, _next) {
  const mapped = ERROR_STATUS_MAP[err.code] || {
    status: 500,
    errorName: 'InternalServerError',
  };

  const { status, errorName } = mapped;
  const isServerError = status >= 500;

  if (isServerError) {
    console.error(err.stack || err);
  }

  const message = isServerError
    ? 'An unexpected internal server error occurred.'
    : err.message;

  if (isApiRequest(req)) {
    const payload = { error: errorName, message };
    if (!isServerError && err.details) {
      payload.details = err.details;
    }
    return res.status(status).json(payload);
  }

  if (res.locals.formContext && (status === 400 || status === 409)) {
    const { mode, habitId } = res.locals.formContext;
    return res.status(status).render('habits/form', {
      pageTitle: mode === 'edit' ? 'Edit Habit' : 'New Habit',
      mode,
      habitId,
      values: err.formValues || req.body || {},
      errors: err.details || {},
      formError: message,
      categories: HABIT_CATEGORIES,
      frequencies: HABIT_FREQUENCIES,
      statuses: HABIT_STATUSES,
    });
  }

  return res.status(status).render('error', {
    pageTitle: `${status} ${errorName}`,
    status,
    errorName,
    message,
    details: !isServerError ? err.details : null,
  });
}
