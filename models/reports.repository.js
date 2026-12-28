import pool from '../db/pool.js';

/**
 * Report query (R7): uses INNER JOIN + LEFT JOIN, GROUP BY, and aggregates (COUNT, AVG, MAX)
 * with optional parameterized date range filters.
 */
export async function getHabitSummaryReport({ from = null, to = null } = {}) {
  const sql = `
    SELECT
      u.id AS user_id,
      u.full_name,
      h.category,
      COUNT(DISTINCT h.id)::int AS habit_count,
      COUNT(c.id)::int AS total_check_ins,
      ROUND(AVG(c.mood_score)::numeric, 2) AS avg_mood,
      MAX(h.best_streak)::int AS max_best_streak
    FROM users u
    INNER JOIN habits h ON h.user_id = u.id
    LEFT JOIN check_ins c
      ON c.habit_id = h.id
      AND ($1::date IS NULL OR c.check_in_date >= $1::date)
      AND ($2::date IS NULL OR c.check_in_date <= $2::date)
    GROUP BY u.id, u.full_name, h.category
    ORDER BY total_check_ins DESC, u.full_name ASC, h.category ASC
  `;

  const res = await pool.query(sql, [from, to]);
  return res.rows.map((row) => ({
    userId: row.user_id,
    fullName: row.full_name,
    category: row.category,
    habitCount: row.habit_count,
    totalCheckIns: row.total_check_ins,
    avgMood: row.avg_mood === null ? null : Number(row.avg_mood),
    maxBestStreak: row.max_best_streak,
  }));
}
