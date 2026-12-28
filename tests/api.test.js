import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../app.js';
import { errorHandler } from '../middlewares/error-handler.js';
import {
  clearHolidaysCache,
  getPublicRestDays,
  validateHolidayParams,
} from '../services/holidays.client.js';

describe('External API client (Nager.Date rest days)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearHolidaysCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('validates year and country before calling the external API (400)', () => {
    assert.throws(
      () => validateHolidayParams({ year: '1800', country: 'INVALID' }),
      (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details.year && err.details.country)
    );
  });

  it('cleans response fields, computes summary values, and serves second call from memory cache', async () => {
    let fetchCalls = 0;
    globalThis.fetch = async () => {
      fetchCalls += 1;
      return {
        ok: true,
        status: 200,
        async json() {
          return [
            {
              date: '2026-03-21',
              localName: 'Наурыз мейрамы',
              name: 'Nauryz Meyrami',
              countryCode: 'KZ',
              fixed: true,
              global: true,
              counties: null,
              launchYear: null,
              types: ['Public'],
            },
            {
              date: '2026-12-16',
              localName: 'Тәуелсіздік күні',
              name: 'Independence Day',
              countryCode: 'KZ',
              fixed: true,
              global: true,
              types: ['Public'],
            },
          ];
        },
      };
    };

    const first = await getPublicRestDays({ year: 2026, country: 'KZ' });
    assert.equal(fetchCalls, 1);
    assert.equal(first.cached, false);
    assert.equal(first.totalRestDays, 2);
    assert.equal(first.restDays[0].name, 'Nauryz Meyrami');
    assert.equal(first.restDays[0].counties, undefined);

    const second = await getPublicRestDays({ year: 2026, country: 'KZ' });
    assert.equal(fetchCalls, 1, 'Second call must be served from cache');
    assert.equal(second.cached, true);
    assert.equal(second.cacheLayer, 'memory');
  });

  it('maps external 404 -> NotFoundError, 500 -> BadGatewayError, and timeout -> GatewayTimeoutError', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 404 });
    await assert.rejects(
      () => getPublicRestDays({ year: 2026, country: 'ZZ' }),
      (err) => err.code === 'NOT_FOUND'
    );

    globalThis.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(
      () => getPublicRestDays({ year: 2026, country: 'KZ' }),
      (err) => err.code === 'BAD_GATEWAY'
    );

    globalThis.fetch = async () => {
      const e = new Error('Timed out');
      e.name = 'TimeoutError';
      throw e;
    };
    await assert.rejects(
      () => getPublicRestDays({ year: 2026, country: 'KZ' }),
      (err) => err.code === 'GATEWAY_TIMEOUT'
    );
  });
});

describe('PostgreSQL error code mapping in errorHandler', () => {
  function runHandler(err, method = 'POST', originalUrl = '/api/habits') {
    let statusCode;
    let jsonBody;
    const req = { method, originalUrl, body: {} };
    const res = {
      locals: {},
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        jsonBody = payload;
        return this;
      },
    };
    errorHandler(err, req, res, () => {});
    return { statusCode, jsonBody };
  }

  it('maps 23505 -> 409, 23503 (DELETE -> 409, POST -> 400), 23514 -> 400, 22P02 -> 400', () => {
    const dup = runHandler({ code: '23505', message: 'raw pg unique error' }, 'POST');
    assert.equal(dup.statusCode, 409);
    assert.equal(dup.jsonBody.error, 'Conflict');
    assert.ok(!dup.jsonBody.message.includes('raw pg'));

    const fkDel = runHandler({ code: '23503', message: 'raw pg fk delete' }, 'DELETE');
    assert.equal(fkDel.statusCode, 409);

    const fkPost = runHandler({ code: '23503', message: 'raw pg fk insert' }, 'POST');
    assert.equal(fkPost.statusCode, 400);

    const chk = runHandler({ code: '23514', message: 'raw pg check' }, 'POST');
    assert.equal(chk.statusCode, 400);

    const badUuid = runHandler({ code: '22P02', message: 'invalid input syntax for type uuid' }, 'GET');
    assert.equal(badUuid.statusCode, 400);
  });
});

describe('Express 5 API HTTP Integration Tests', () => {
  it('GET /api/calculate returns 200 JSON for valid input and 400 for invalid input', async () => {
    const okRes = await request(app)
      .get('/api/calculate')
      .query({ wakeUpTime: '07:00', fallAsleepMin: '15' });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.result.cycleMinutes, 90);

    const badRes = await request(app)
      .get('/api/calculate')
      .query({ wakeUpTime: '99:99', fallAsleepMin: '999' });
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.error, 'ValidationError');
  });

  it('GET /api/external/holidays returns 400 for invalid query before calling external API', async () => {
    const res = await request(app)
      .get('/api/external/holidays')
      .query({ country: 'BAD', year: '1900' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
  });

  it('GET /api/unknown returns 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'NotFound');
  });
});
