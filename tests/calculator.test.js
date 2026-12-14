import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { calculateSleepCycles } from '../lib/calculator.js';
import { validateSleepInput } from '../lib/validate.js';

describe('calculateSleepCycles (Variant 8 — Habit Tracker)', () => {
  it('typical input 1: wake-up 07:00 with default 15 min fall-asleep time (optimal category)', () => {
    const res = calculateSleepCycles({ wakeUpTime: '07:00', fallAsleepMin: 15 });

    assert.equal(res.cycleMinutes, 90);
    assert.equal(res.category, 'optimal');
    assert.equal(res.categoryLabel, 'Optimal sleep latency');
    assert.deepEqual(res.options, [
      { cycles: 6, bedtime: '21:45', sleepHours: 9, label: 'Extended recovery' },
      { cycles: 5, bedtime: '23:15', sleepHours: 7.5, label: 'Optimal' },
      { cycles: 4, bedtime: '00:45', sleepHours: 6, label: 'Minimum' },
    ]);
  });

  it('typical input 2: wake-up 06:30 with 30 min fall-asleep time (moderate category)', () => {
    const res = calculateSleepCycles({ wakeUpTime: '06:30', fallAsleepMin: 30 });

    assert.equal(res.category, 'moderate');
    assert.equal(res.categoryLabel, 'Delayed sleep latency');
    assert.deepEqual(
      res.options.map((o) => [o.cycles, o.bedtime, o.sleepHours]),
      [
        [6, '21:00', 9],
        [5, '22:30', 7.5],
        [4, '00:00', 6],
      ]
    );
  });

  it('boundary: midnight wake-up 00:00 with 0 min fall-asleep time wraps cleanly into previous day', () => {
    const res = calculateSleepCycles({ wakeUpTime: '00:00', fallAsleepMin: 0 });

    assert.equal(res.category, 'optimal');
    assert.deepEqual(
      res.options.map((o) => o.bedtime),
      ['15:00', '16:30', '18:00']
    );
  });

  it('boundary: fallAsleepMin exactly 20 is optimal, 21 switches to moderate', () => {
    const at20 = calculateSleepCycles({ wakeUpTime: '08:00', fallAsleepMin: 20 });
    const at21 = calculateSleepCycles({ wakeUpTime: '08:00', fallAsleepMin: 21 });

    assert.equal(at20.category, 'optimal');
    assert.equal(at20.options[0].bedtime, '22:40');

    assert.equal(at21.category, 'moderate');
    assert.equal(at21.options[0].bedtime, '22:39');
  });

  it('boundary: fallAsleepMin exactly 45 is moderate, 46 switches to high', () => {
    const at45 = calculateSleepCycles({ wakeUpTime: '08:00', fallAsleepMin: 45 });
    const at46 = calculateSleepCycles({ wakeUpTime: '08:00', fallAsleepMin: 46 });

    assert.equal(at45.category, 'moderate');
    assert.equal(at45.options[1].bedtime, '23:45');

    assert.equal(at46.category, 'high');
    assert.equal(at46.options[1].bedtime, '23:44');
  });

  it('boundary: maximum valid wake-up 23:59 with maximum fallAsleepMin 120 (high category)', () => {
    const res = calculateSleepCycles({ wakeUpTime: '23:59', fallAsleepMin: 120 });

    assert.equal(res.category, 'high');
    assert.equal(res.categoryLabel, 'High sleep latency');
    assert.deepEqual(
      res.options.map((o) => o.bedtime),
      ['12:59', '14:29', '15:59']
    );
  });
});

describe('validateSleepInput', () => {
  it('defaults empty fallAsleepMin to 15 without converting empty string to 0', () => {
    const res = validateSleepInput({ wakeUpTime: '07:30', fallAsleepMin: '' });
    assert.equal(res.ok, true);
    assert.deepEqual(res.values, { wakeUpTime: '07:30', fallAsleepMin: 15 });
  });

  it('returns all field errors at once when both inputs are invalid', () => {
    const res = validateSleepInput({ wakeUpTime: '25:99', fallAsleepMin: '200' });
    assert.equal(res.ok, false);
    assert.ok(res.errors.wakeUpTime);
    assert.ok(res.errors.fallAsleepMin);
    assert.equal(res.values.wakeUpTime, '25:99');
    assert.equal(res.values.fallAsleepMin, '200');
  });
});
