export const DEFAULT_FALL_ASLEEP_MIN = 15;
export const MIN_FALL_ASLEEP_MIN = 0;
export const MAX_FALL_ASLEEP_MIN = 120;

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const INTEGER_REGEX = /^-?\d+$/;

/**
 * Validates raw sleep cycle calculator input from form body or query string.
 * Returns all validation errors at once, one message per field.
 *
 * @param {Record<string, unknown>} raw
 * @returns {{
 *   ok: boolean,
 *   values: { wakeUpTime: string, fallAsleepMin: number | string },
 *   errors: Record<string, string>
 * }}
 */
export function validateSleepInput(raw = {}) {
  const errors = {};

  const rawWakeUpTime = raw.wakeUpTime == null ? '' : String(raw.wakeUpTime).trim();
  const rawFallAsleep = raw.fallAsleepMin == null ? '' : String(raw.fallAsleepMin).trim();

  // 1. Validate wakeUpTime (required, HH:MM 24-hour format)
  if (rawWakeUpTime === '') {
    errors.wakeUpTime = 'Wake-up time is required (HH:MM in 24-hour format).';
  } else if (!TIME_24H_REGEX.test(rawWakeUpTime)) {
    errors.wakeUpTime = 'Wake-up time must be a valid 24-hour time between 00:00 and 23:59.';
  }

  // 2. Validate fallAsleepMin (optional, defaults to 15; integer 0..120)
  // Check string format BEFORE calling Number() so empty/invalid strings never silently become 0.
  let fallAsleepMin = DEFAULT_FALL_ASLEEP_MIN;
  if (rawFallAsleep !== '') {
    if (!INTEGER_REGEX.test(rawFallAsleep)) {
      errors.fallAsleepMin = `Time to fall asleep must be a whole number between ${MIN_FALL_ASLEEP_MIN} and ${MAX_FALL_ASLEEP_MIN} minutes.`;
    } else {
      const parsed = Number(rawFallAsleep);
      if (parsed < MIN_FALL_ASLEEP_MIN || parsed > MAX_FALL_ASLEEP_MIN) {
        errors.fallAsleepMin = `Time to fall asleep must be between ${MIN_FALL_ASLEEP_MIN} and ${MAX_FALL_ASLEEP_MIN} minutes.`;
      } else {
        fallAsleepMin = parsed;
      }
    }
  }

  const ok = Object.keys(errors).length === 0;

  return {
    ok,
    values: ok
      ? { wakeUpTime: rawWakeUpTime, fallAsleepMin }
      : { wakeUpTime: rawWakeUpTime, fallAsleepMin: rawFallAsleep },
    errors,
  };
}

/**
 * Validates the ?limit= query parameter for GET /api/history (1..100, default 20).
 *
 * @param {string | null | undefined} rawLimit
 * @returns {{ ok: boolean, value?: number, error?: string }}
 */
export function validateHistoryLimit(rawLimit) {
  if (rawLimit === null || rawLimit === undefined) {
    return { ok: true, value: 20 };
  }

  const trimmed = String(rawLimit).trim();
  if (trimmed === '' || !INTEGER_REGEX.test(trimmed)) {
    return { ok: false, error: 'Limit must be an integer between 1 and 100.' };
  }

  const parsed = Number(trimmed);
  if (parsed < 1 || parsed > 100) {
    return { ok: false, error: 'Limit must be an integer between 1 and 100.' };
  }

  return { ok: true, value: parsed };
}
