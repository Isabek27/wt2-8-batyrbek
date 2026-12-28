import pool from '../db/pool.js';
import { NotFoundError } from '../lib/errors.js';

function mapCheckInRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    habitId: row.habit_id,
    checkInDate: row.check_in_date,
    note: row.note,
    moodScore: row.mood_score,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export async function findByHabitId(habitId) {
  const sql = `
    SELECT
      id,
      habit_id,
      to_char(check_in_date, 'YYYY-MM-DD') AS check_in_date,
      note,
      mood_score,
      created_at
    FROM check_ins
    WHERE habit_id = $1
    ORDER BY check_in_date DESC, created_at DESC
  `;
  const res = await pool.query(sql, [habitId]);
  return res.rows.map(mapCheckInRow);
}

/**
 * Transaction (R6): changes TWO tables (check_ins + habits) atomically.
 * 1. Locks the parent habit row with SELECT ... FOR UPDATE.
 * 2. Inserts a new check-in row into check_ins.
 * 3. Updates current_streak and best_streak on habits.
 * If any statement fails, ROLLBACK runs and nothing is saved.
 */
export async function createWithStreakUpdate(habitId, { checkInDate, note = '', moodScore = null }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const habitRes = await client.query(
      'SELECT id, current_streak, best_streak FROM habits WHERE id = $1 FOR UPDATE',
      [habitId]
    );

    if (habitRes.rowCount === 0) {
      throw new NotFoundError(`Habit with id "${habitId}" was not found.`);
    }

    const insertRes = await client.query(
      `
      INSERT INTO check_ins (habit_id, check_in_date, note, mood_score)
      VALUES ($1, $2, $3, $4)
      RETURNING
        id,
        habit_id,
        to_char(check_in_date, 'YYYY-MM-DD') AS check_in_date,
        note,
        mood_score,
        created_at
      `,
      [habitId, checkInDate, note || '', moodScore]
    );

    const newStreak = habitRes.rows[0].current_streak + 1;
    const newBest = Math.max(habitRes.rows[0].best_streak, newStreak);

    const updateRes = await client.query(
      `
      UPDATE habits
      SET
        current_streak = $1,
        best_streak = $2,
        updated_at = now()
      WHERE id = $3
      RETURNING
        id,
        title,
        current_streak,
        best_streak,
        updated_at
      `,
      [newStreak, newBest, habitId]
    );

    await client.query('COMMIT');

    const updatedHabit = updateRes.rows[0];
    return {
      checkIn: mapCheckInRow(insertRes.rows[0]),
      habit: {
        id: updatedHabit.id,
        title: updatedHabit.title,
        currentStreak: updatedHabit.current_streak,
        bestStreak: updatedHabit.best_streak,
        updatedAt:
          updatedHabit.updated_at instanceof Date
            ? updatedHabit.updated_at.toISOString()
            : updatedHabit.updated_at,
      },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
