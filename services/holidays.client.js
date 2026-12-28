import pool from '../db/pool.js';
import {
  BadGatewayError,
  GatewayTimeoutError,
  NotFoundError,
  ValidationError,
} from '../lib/errors.js';

const DEFAULT_BASE_URL = 'https://date.nager.at/api/v3';
const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const COUNTRY_RE = /^[A-Z]{2}$/;
const YEAR_RE = /^\d{4}$/;

// In-memory cache: key -> { payload, fetchedAt }
const memoryCache = new Map();

export function clearHolidaysCache() {
  memoryCache.clear();
}

function getConfig() {
  return {
    baseUrl: (process.env.NAGER_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    timeoutMs: Number(process.env.EXTERNAL_API_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS,
    cacheTtlMs: Number(process.env.EXTERNAL_CACHE_TTL_MS) || DEFAULT_CACHE_TTL_MS,
  };
}

export function validateHolidayParams(raw = {}) {
  const errors = {};
  const rawYear = raw.year == null || String(raw.year).trim() === ''
    ? String(new Date().getUTCFullYear())
    : String(raw.year).trim();
  const rawCountry = raw.country == null || String(raw.country).trim() === ''
    ? 'KZ'
    : String(raw.country).trim().toUpperCase();

  let year;
  if (!YEAR_RE.test(rawYear)) {
    errors.year = 'year must be a 4-digit year between 2000 and 2100.';
  } else {
    year = Number(rawYear);
    if (year < 2000 || year > 2100) {
      errors.year = 'year must be between 2000 and 2100.';
    }
  }

  if (!COUNTRY_RE.test(rawCountry)) {
    errors.country = 'country must be a 2-letter ISO code (for example KZ).';
  }

  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Invalid external API query parameters.', errors);
  }

  return { year, country: rawCountry };
}

async function readDbCache(cacheKey, cacheTtlMs) {
  if (!process.env.DATABASE_URL) return null;
  try {
    const res = await pool.query(
      'SELECT payload, fetched_at FROM api_cache WHERE cache_key = $1',
      [cacheKey]
    );
    if (res.rowCount === 0) return null;
    const fetchedAt = new Date(res.rows[0].fetched_at).getTime();
    if (Date.now() - fetchedAt <= cacheTtlMs) {
      return { payload: res.rows[0].payload, fetchedAt };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeDbCache(cacheKey, payload) {
  if (!process.env.DATABASE_URL) return;
  try {
    await pool.query(
      `
      INSERT INTO api_cache (cache_key, payload, fetched_at)
      VALUES ($1, $2::jsonb, now())
      ON CONFLICT (cache_key)
      DO UPDATE SET payload = EXCLUDED.payload, fetched_at = now()
      `,
      [cacheKey, JSON.stringify(payload)]
    );
  } catch (err) {
    console.error('Failed to persist external API cache to PostgreSQL:', err.message);
  }
}

function buildRestDayPayload(year, country, rawHolidays) {
  const todayIso = new Date().toISOString().slice(0, 10);

  // Return only the fields we need (<= 10 fields per item)
  const restDays = rawHolidays.map((item) => ({
    date: item.date,
    name: item.name,
    localName: item.localName,
    global: Boolean(item.global),
    types: Array.isArray(item.types) ? item.types : [],
  }));

  // Server-side computed summary fields
  const upcoming = restDays.filter((d) => d.date >= todayIso);
  const nextRestDay = upcoming[0] || null;

  return {
    country,
    year,
    totalRestDays: restDays.length,
    upcomingRestDaysCount: upcoming.length,
    nextRestDay,
    restDays,
  };
}

/**
 * Fetches KZ (or requested country) public holidays as Habit Tracker "rest days"
 * from Nager.Date with timeout, status mapping, cleaned fields, and 10-min caching.
 */
export async function getPublicRestDays(rawParams = {}) {
  const { year, country } = validateHolidayParams(rawParams);
  const { baseUrl, timeoutMs, cacheTtlMs } = getConfig();
  const cacheKey = `nager:${country}:${year}`;

  // 1. Check in-memory cache first
  const memEntry = memoryCache.get(cacheKey);
  if (memEntry && Date.now() - memEntry.fetchedAt <= cacheTtlMs) {
    return {
      ...memEntry.payload,
      cached: true,
      cacheLayer: 'memory',
    };
  }

  // 2. Check PostgreSQL persistent cache (Bonus: survives server restarts)
  const dbEntry = await readDbCache(cacheKey, cacheTtlMs);
  if (dbEntry) {
    memoryCache.set(cacheKey, dbEntry);
    return {
      ...dbEntry.payload,
      cached: true,
      cacheLayer: 'postgres',
    };
  }

  // 3. Call external API with timeout
  const url = `${baseUrl}/PublicHolidays/${year}/${country}`;
  let response;
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new GatewayTimeoutError('External holidays API timed out.');
    }
    throw new BadGatewayError('Could not reach external holidays API.');
  }

  if (response.status === 404) {
    throw new NotFoundError(`No public holidays found for ${country} in ${year}.`);
  }
  if (!response.ok) {
    throw new BadGatewayError(`External holidays API responded with status ${response.status}.`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new BadGatewayError('External holidays API returned invalid JSON.');
  }

  if (!Array.isArray(data) || data.length === 0) {
    throw new NotFoundError(`No public holidays found for ${country} in ${year}.`);
  }

  const payload = buildRestDayPayload(year, country, data);
  const now = Date.now();
  memoryCache.set(cacheKey, { payload, fetchedAt: now });
  await writeDbCache(cacheKey, payload);

  return {
    ...payload,
    cached: false,
    cacheLayer: 'none',
  };
}
