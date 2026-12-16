import { ValidationError } from '../lib/errors.js';

const INTEGER_REGEX = /^-?\d+$/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarDate(value) {
  const match = DATE_REGEX.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Pure schema validator supporting string, number, integer, date, enum,
 * required, min, and max. Collects all field errors at once.
 *
 * @param {Record<string, object>} schema
 * @param {Record<string, unknown>} rawInput
 * @returns {{ ok: boolean, values: Record<string, unknown>, errors: Record<string, string>, rawValues: Record<string, string> }}
 */
export function validatePayload(schema, rawInput = {}) {
  const errors = {};
  const values = {};
  const rawValues = {};

  for (const [field, rule] of Object.entries(schema)) {
    const raw = rawInput[field];
    const strVal = raw === undefined || raw === null ? '' : String(raw).trim();
    rawValues[field] = strVal;

    if (strVal === '') {
      if (rule.required) {
        errors[field] = `${field} is required.`;
      } else {
        values[field] = rule.type === 'string' ? '' : null;
      }
      continue;
    }

    switch (rule.type) {
      case 'string': {
        if (rule.min !== undefined && strVal.length < rule.min) {
          errors[field] = `${field} must be at least ${rule.min} characters.`;
        } else if (rule.max !== undefined && strVal.length > rule.max) {
          errors[field] = `${field} must be at most ${rule.max} characters.`;
        } else {
          values[field] = strVal;
        }
        break;
      }

      case 'number': {
        const num = Number(strVal);
        if (!Number.isFinite(num)) {
          errors[field] = `${field} must be a valid number.`;
        } else if (rule.min !== undefined && num < rule.min) {
          errors[field] = `${field} must be at least ${rule.min}.`;
        } else if (rule.max !== undefined && num > rule.max) {
          errors[field] = `${field} must be at most ${rule.max}.`;
        } else {
          values[field] = num;
        }
        break;
      }

      case 'integer': {
        if (!INTEGER_REGEX.test(strVal)) {
          errors[field] = `${field} must be a whole number.`;
        } else {
          const num = Number(strVal);
          if (rule.min !== undefined && num < rule.min) {
            errors[field] = `${field} must be at least ${rule.min}.`;
          } else if (rule.max !== undefined && num > rule.max) {
            errors[field] = `${field} must be at most ${rule.max}.`;
          } else {
            values[field] = num;
          }
        }
        break;
      }

      case 'date': {
        if (!isValidCalendarDate(strVal)) {
          errors[field] = `${field} must be a valid date in YYYY-MM-DD format.`;
        } else if (rule.min !== undefined && strVal < rule.min) {
          errors[field] = `${field} must be on or after ${rule.min}.`;
        } else if (rule.max !== undefined && strVal > rule.max) {
          errors[field] = `${field} must be on or before ${rule.max}.`;
        } else {
          values[field] = strVal;
        }
        break;
      }

      case 'enum': {
        const allowed = Array.isArray(rule.values) ? rule.values : [];
        if (!allowed.includes(strVal)) {
          errors[field] = `${field} must be one of: ${allowed.join(', ')}.`;
        } else {
          values[field] = strVal;
        }
        break;
      }

      default:
        values[field] = strVal;
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors,
    rawValues,
  };
}

/**
 * Express middleware factory that validates req.body against a schema.
 * Collects all field errors and calls next(ValidationError) on failure.
 */
export function validate(schema) {
  return (req, res, next) => {
    const result = validatePayload(schema, req.body || {});
    if (!result.ok) {
      return next(
        new ValidationError(
          'Please fix the highlighted validation errors.',
          result.errors,
          result.rawValues
        )
      );
    }

    req.validatedBody = result.values;
    return next();
  };
}
