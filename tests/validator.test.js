import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { validatePayload } from '../middlewares/validate.js';
import { habitSchema } from '../services/habits.service.js';

describe('validatePayload middleware validator', () => {
  it('accepts a valid habit payload and coerces integer fields', () => {
    const res = validatePayload(habitSchema, {
      title: '  Morning Stretch  ',
      description: '10 minutes of mobility work',
      category: 'fitness',
      frequency: 'daily',
      status: 'active',
      targetPerWeek: '7',
      currentStreak: '5',
      bestStreak: '12',
      startDate: '2026-11-01',
    });

    assert.equal(res.ok, true);
    assert.deepEqual(res.errors, {});
    assert.equal(res.values.title, 'Morning Stretch');
    assert.equal(res.values.targetPerWeek, 7);
    assert.equal(res.values.currentStreak, 5);
    assert.equal(res.values.bestStreak, 12);
  });

  it('collects all errors at once when required fields are missing or invalid', () => {
    const res = validatePayload(habitSchema, {
      title: 'A',
      category: 'unknown',
      frequency: 'hourly',
      status: '',
      targetPerWeek: '10',
      currentStreak: '-2',
      bestStreak: '3.5',
      startDate: '2026-02-30',
    });

    assert.equal(res.ok, false);
    assert.ok(res.errors.title);
    assert.ok(res.errors.category);
    assert.ok(res.errors.frequency);
    assert.ok(res.errors.status);
    assert.ok(res.errors.targetPerWeek);
    assert.ok(res.errors.currentStreak);
    assert.ok(res.errors.bestStreak);
    assert.ok(res.errors.startDate);
  });

  it('validates floating-point number fields with min and max bounds', () => {
    const numericSchema = {
      hours: { type: 'number', required: true, min: 0.5, max: 12 },
    };

    const valid = validatePayload(numericSchema, { hours: '7.5' });
    assert.equal(valid.ok, true);
    assert.equal(valid.values.hours, 7.5);

    const tooLow = validatePayload(numericSchema, { hours: '0.2' });
    assert.equal(tooLow.ok, false);
    assert.ok(tooLow.errors.hours);

    const invalid = validatePayload(numericSchema, { hours: 'abc' });
    assert.equal(invalid.ok, false);
    assert.ok(invalid.errors.hours);
  });

  it('allows optional empty string fields while enforcing max length', () => {
    const valid = validatePayload(habitSchema, {
      title: 'Evening Walk',
      description: '',
      category: 'health',
      frequency: 'daily',
      status: 'active',
      targetPerWeek: '5',
      currentStreak: '0',
      bestStreak: '0',
      startDate: '2026-12-01',
    });
    assert.equal(valid.ok, true);
    assert.equal(valid.values.description, '');

    const tooLong = validatePayload(habitSchema, {
      title: 'Evening Walk',
      description: 'x'.repeat(501),
      category: 'health',
      frequency: 'daily',
      status: 'active',
      targetPerWeek: '5',
      currentStreak: '0',
      bestStreak: '0',
      startDate: '2026-12-01',
    });
    assert.equal(tooLong.ok, false);
    assert.ok(tooLong.errors.description);
  });
});
