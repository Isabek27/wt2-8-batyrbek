import { ValidationError } from '../lib/errors.js';

const INT_RE = /^-?\d+$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidDate(value) {
  const match = DATE_RE.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validatePayload(schema, rawInput = {}) {
  const errors = {};
  const values = {};
  const rawValues = {};

  for (const [field, rule] of Object.entries(schema)) {
    const str = rawInput[field] == null ? '' : String(rawInput[field]).trim();
    rawValues[field] = str;

    if (str === '') {
      if (rule.required) {
        errors[field] = `${field} is required.`;
      } else {
        values[field] = rule.type === 'string' ? '' : null;
      }
      continue;
    }

    if (rule.type === 'string') {
      if (rule.min !== undefined && str.length < rule.min) {
        errors[field] = `${field} must be at least ${rule.min} characters.`;
      } else if (rule.max !== undefined && str.length > rule.max) {
        errors[field] = `${field} must be at most ${rule.max} characters.`;
      } else {
        values[field] = str;
      }
    } else if (rule.type === 'number') {
      const num = Number(str);
      if (!Number.isFinite(num)) {
        errors[field] = `${field} must be a valid number.`;
      } else if (rule.min !== undefined && num < rule.min) {
        errors[field] = `${field} must be at least ${rule.min}.`;
      } else if (rule.max !== undefined && num > rule.max) {
        errors[field] = `${field} must be at most ${rule.max}.`;
      } else {
        values[field] = num;
      }
    } else if (rule.type === 'integer') {
      const num = Number(str);
      if (!INT_RE.test(str)) {
        errors[field] = `${field} must be a whole number.`;
      } else if (rule.min !== undefined && num < rule.min) {
        errors[field] = `${field} must be at least ${rule.min}.`;
      } else if (rule.max !== undefined && num > rule.max) {
        errors[field] = `${field} must be at most ${rule.max}.`;
      } else {
        values[field] = num;
      }
    } else if (rule.type === 'date') {
      if (!isValidDate(str)) {
        errors[field] = `${field} must be a valid date in YYYY-MM-DD format.`;
      } else if (rule.min !== undefined && str < rule.min) {
        errors[field] = `${field} must be on or after ${rule.min}.`;
      } else if (rule.max !== undefined && str > rule.max) {
        errors[field] = `${field} must be on or before ${rule.max}.`;
      } else {
        values[field] = str;
      }
    } else if (rule.type === 'enum') {
      if (!rule.values.includes(str)) {
        errors[field] = `${field} must be one of: ${rule.values.join(', ')}.`;
      } else {
        values[field] = str;
      }
    } else {
      values[field] = str;
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors,
    rawValues,
  };
}

export function validate(schema) {
  return (req, _res, next) => {
    const result = validatePayload(schema, req.body || {});
    if (!result.ok) {
      return next(
        new ValidationError('Please fix the highlighted validation errors.', result.errors, result.rawValues)
      );
    }

    req.validatedBody = result.values;
    next();
  };
}
