import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';

import app from '../app.js';
import { getDataFilePath, setDataFilePath } from '../models/habits.repository.js';

describe('Express 5 API & MVC Integration Tests', () => {
  let tempDir;
  let originalDataFile;

  before(async () => {
    originalDataFile = getDataFilePath();
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'habits-a2-test-'));
    const tempFile = path.join(tempDir, 'habits.json');
    await copyFile(originalDataFile, tempFile);
    setDataFilePath(tempFile);
  });

  after(async () => {
    setDataFilePath(originalDataFile);
    await rm(tempDir, { recursive: true, force: true });
  });

  it('GET /api/habits returns 200 and JSON array of seeded habits', async () => {
    const res = await request(app).get('/api/habits');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.ok(res.body.length >= 8);
  });

  it('GET /api/habits supports search (q), category filter, and sorting', async () => {
    const res = await request(app)
      .get('/api/habits')
      .query({ category: 'sleep', sort: 'currentStreak', order: 'desc' });

    assert.equal(res.status, 200);
    assert.ok(res.body.length >= 2);
    assert.ok(res.body.every((h) => h.category === 'sleep'));
    assert.ok(res.body[0].currentStreak >= res.body[1].currentStreak);
  });

  it('GET /api/habits returns 400 JSON for invalid sort or order query values', async () => {
    const res = await request(app)
      .get('/api/habits')
      .query({ sort: 'invalidField', order: 'sideways' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
    assert.ok(res.body.details.sort);
    assert.ok(res.body.details.order);
  });

  it('GET /api/habits/:id returns 200 for existing habit and 404 JSON for missing id', async () => {
    const okRes = await request(app).get('/api/habits/a1b2c3d4-1001-4a8b-9c01-000000000001');
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.id, 'a1b2c3d4-1001-4a8b-9c01-000000000001');

    const notFoundRes = await request(app).get('/api/habits/non-existent-id');
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.body.error, 'NotFound');
    assert.ok(notFoundRes.body.message);
  });

  it('GET /api/calculate returns 200 JSON for valid input and 400 JSON for invalid input', async () => {
    const okRes = await request(app)
      .get('/api/calculate')
      .query({ wakeUpTime: '07:00', fallAsleepMin: '15' });

    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.result.cycleMinutes, 90);
    assert.equal(okRes.body.result.options.length, 3);

    const badRes = await request(app)
      .get('/api/calculate')
      .query({ wakeUpTime: '99:99', fallAsleepMin: '999' });

    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.error, 'ValidationError');
  });

  it('GET /api/unknown returns 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'NotFound');
  });

  it('POST /habits creates a habit (303 PRG), enforces unique title (409), and escapes XSS', async () => {
    const xssTitle = '<script>alert(1)</script>';
    const createRes = await request(app)
      .post('/habits')
      .type('form')
      .send({
        title: xssTitle,
        description: 'Testing XSS escaping and PRG flow',
        category: 'learning',
        frequency: 'daily',
        status: 'active',
        targetPerWeek: '5',
        currentStreak: '2',
        bestStreak: '4',
        startDate: '2026-12-01',
      });

    assert.equal(createRes.status, 303);
    assert.match(createRes.headers.location, /^\/habits\/.+\?msg=created$/);

    // Follow redirect to details page and confirm HTML escaping
    const detailsRes = await request(app).get(createRes.headers.location);
    assert.equal(detailsRes.status, 200);
    assert.ok(detailsRes.text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!detailsRes.text.includes('<script>alert(1)</script>'));

    // Duplicate title triggers 409 Conflict business rule
    const dupRes = await request(app)
      .post('/habits')
      .type('form')
      .send({
        title: xssTitle,
        description: 'Duplicate test',
        category: 'learning',
        frequency: 'daily',
        status: 'active',
        targetPerWeek: '5',
        currentStreak: '1',
        bestStreak: '2',
        startDate: '2026-12-01',
      });

    assert.equal(dupRes.status, 409);
    assert.ok(dupRes.text.includes('already exists'));
  });

  it('POST /habits enforces streak business rule (bestStreak >= currentStreak -> 400)', async () => {
    const res = await request(app)
      .post('/habits')
      .type('form')
      .send({
        title: 'Invalid Streak Habit',
        description: '',
        category: 'health',
        frequency: 'daily',
        status: 'active',
        targetPerWeek: '5',
        currentStreak: '10',
        bestStreak: '3',
        startDate: '2026-12-01',
      });

    assert.equal(res.status, 400);
    assert.ok(res.text.includes('Best streak must be greater than or equal to current streak'));
  });

  it('GET /habits supports pagination preserving filters', async () => {
    const res = await request(app).get('/habits').query({ page: '1', limit: '4', sort: 'title', order: 'asc' });
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('Page 1 of'));
    assert.ok(res.text.includes('page=2'));
    assert.ok(res.text.includes('sort=title'));
  });

  it('Update and Delete flows follow 303 PRG and persist changes', async () => {
    const id = 'a1b2c3d4-1002-4a8b-9c01-000000000002';

    const editFormRes = await request(app).get(`/habits/${id}/edit`);
    assert.equal(editFormRes.status, 200);
    assert.ok(editFormRes.text.includes('Morning Hydration'));

    const updateRes = await request(app)
      .post(`/habits/${id}`)
      .type('form')
      .send({
        title: 'Morning Hydration Updated',
        description: 'Drink 600 ml of water',
        category: 'health',
        frequency: 'daily',
        status: 'active',
        targetPerWeek: '7',
        currentStreak: '29',
        bestStreak: '40',
        startDate: '2026-09-15',
      });
    assert.equal(updateRes.status, 303);
    assert.equal(updateRes.headers.location, `/habits/${id}?msg=updated`);

    const deleteRes = await request(app).post(`/habits/${id}/delete`);
    assert.equal(deleteRes.status, 303);
    assert.equal(deleteRes.headers.location, '/habits?msg=deleted');

    const afterDelete = await request(app).get(`/api/habits/${id}`);
    assert.equal(afterDelete.status, 404);
  });

  it('HTML pages (/, /about, /calculator, and 404) return expected status codes', async () => {
    const home = await request(app).get('/');
    assert.equal(home.status, 200);
    assert.ok(home.text.includes('Isabek Batyrbek'));
    assert.ok(home.text.includes('254085'));

    const about = await request(app).get('/about');
    assert.equal(about.status, 200);
    assert.ok(about.text.includes('SE-2524'));

    const calcOk = await request(app).get('/calculator?wakeUpTime=07:00&fallAsleepMin=15');
    assert.equal(calcOk.status, 200);
    assert.ok(calcOk.text.includes('23:15'));

    const calcBad = await request(app).get('/calculator?wakeUpTime=bad&fallAsleepMin=999');
    assert.equal(calcBad.status, 400);

    const notFound = await request(app).get('/this-page-does-not-exist');
    assert.equal(notFound.status, 404);
    assert.ok(notFound.text.includes('NotFound'));
  });
});
