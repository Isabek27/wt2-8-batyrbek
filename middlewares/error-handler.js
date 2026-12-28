import {
  HABIT_CATEGORIES,
  HABIT_FREQUENCIES,
  HABIT_STATUSES,
} from '../services/habits.service.js';

const APP_ERROR_STATUS_MAP = {
  VALIDATION_ERROR: { status: 400, errorName: 'ValidationError' },
  NOT_FOUND: { status: 404, errorName: 'NotFound' },
  CONFLICT: { status: 409, errorName: 'Conflict' },
  BAD_GATEWAY: { status: 502, errorName: 'BadGateway' },
  GATEWAY_TIMEOUT: { status: 504, errorName: 'GatewayTimeout' },
};

function isApiRequest(req) {
  return req.originalUrl === '/api' || req.originalUrl.startsWith('/api/');
}

function mapPgError(err, req) {
  switch (err.code) {
    case '23505':
      return {
        status: 409,
        errorName: 'Conflict',
        message: 'A record with these unique values already exists.',
      };
    case '23503':
      if (req.method === 'DELETE') {
        return {
          status: 409,
          errorName: 'Conflict',
          message: 'Cannot delete this record because related records still reference it.',
        };
      }
      return {
        status: 400,
        errorName: 'BadRequest',
        message: 'Referenced record does not exist.',
      };
    case '23514':
      return {
        status: 400,
        errorName: 'BadRequest',
        message: 'Input violates a database check constraint.',
      };
    case '22P02':
      return {
        status: 400,
        errorName: 'BadRequest',
        message: 'Invalid identifier or input syntax.',
      };
    default:
      return null;
  }
}

export function errorHandler(err, req, res, _next) {
  const pgMapped = mapPgError(err, req);
  const appMapped = APP_ERROR_STATUS_MAP[err.code];

  let status = 500;
  let errorName = 'InternalServerError';
  let message = 'An unexpected internal server error occurred.';

  if (pgMapped) {
    // Log raw PostgreSQL error details on server, never return them to client
    console.error(`PostgreSQL error (${err.code}):`, err.message, err.detail || '');
    status = pgMapped.status;
    errorName = pgMapped.errorName;
    message = pgMapped.message;
  } else if (appMapped) {
    status = appMapped.status;
    errorName = appMapped.errorName;
    message = err.message;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    errorName = 'BadRequest';
    message = 'Invalid JSON request body.';
  } else {
    console.error(err.stack || err);
  }

  const isServerError = status >= 500;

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
