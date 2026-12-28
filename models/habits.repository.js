import pool from '../db/pool.js';

export const DEFAULT_USER_ID = '11111111-1111-4111-8111-000000254085';

// Strict whitelist for ORDER BY column names (parameters cannot be used for SQL identifiers)
const SORT_COLUMN_WHITELIST = {
  title: 'h.title',
  targetPerWeek: 'h.target_per_week',
  currentStreak: 'h.current_streak',
  startDate: 'h.start_date',
  createdAt: 'h.created_at',
};

function mapHabitRow(row) {
  if (!row) return null;
  const habit = {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    category: row.category,
    frequency: row.frequency,
    status: row.status,
    targetPerWeek: row.target_per_week,
    currentStreak: row.current_streak,
    bestStreak: row.best_streak,
    startDate: row.start_date,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };

  if (row.user_full_name !== undefined) {
    habit.user = {
      id: row.user_id,
      fullName: row.user_full_name,
      email: row.user_email,
      studentId: row.user_student_id,
    };
  }
  if (row.check_ins !== undefined) {
    habit.checkIns = row.check_ins;
  }
  if (row.tags !== undefined) {
    habit.tags = row.tags;
  }

  return habit;
}

const BASE_SELECT = `
  SELECT
    h.id,
    h.user_id,
    h.title,
    h.description,
    h.category,
    h.frequency,
    h.status,
    h.target_per_week,
    h.current_streak,
    h.best_streak,
    to_char(h.start_date, 'YYYY-MM-DD') AS start_date,
    h.created_at,
    h.updated_at
  FROM habits h
`;

export async function findAll({
  q = '',
  category = '',
  sort = 'createdAt',
  order = 'desc',
  page = 1,
  limit = null,
} = {}) {
  const conditions = [];
  const params = [];

  if (q) {
    params.push(`%${q.toLowerCase()}%`);
    conditions.push(`(lower(h.title) LIKE $${params.length} OR lower(h.description) LIKE $${params.length})`);
  }

  if (category) {
    params.push(category);
    conditions.push(`h.category = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortCol = SORT_COLUMN_WHITELIST[sort] || 'h.created_at';
  const sortDir = order === 'asc' ? 'ASC' : 'DESC';

  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS total FROM habits h ${whereClause}`,
    params
  );
  const total = countRes.rows[0]?.total ?? 0;

  const listParams = [...params];
  let paginationClause = '';
  if (limit) {
    const offset = (page - 1) * limit;
    listParams.push(limit, offset);
    paginationClause = `LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`;
  }

  const listRes = await pool.query(
    `${BASE_SELECT} ${whereClause} ORDER BY ${sortCol} ${sortDir}, h.id ASC ${paginationClause}`,
    listParams
  );

  return {
    items: listRes.rows.map(mapHabitRow),
    total,
  };
}

export async function findById(id) {
  const res = await pool.query(`${BASE_SELECT} WHERE h.id = $1`, [id]);
  return mapHabitRow(res.rows[0]);
}

/**
 * Fetches one habit with its owner (users), related check_ins, and M:N tags
 * in a SINGLE SQL query (no N+1 loop).
 */
export async function findByIdWithRelations(id) {
  const sql = `
    SELECT
      h.id,
      h.user_id,
      h.title,
      h.description,
      h.category,
      h.frequency,
      h.status,
      h.target_per_week,
      h.current_streak,
      h.best_streak,
      to_char(h.start_date, 'YYYY-MM-DD') AS start_date,
      h.created_at,
      h.updated_at,
      u.full_name AS user_full_name,
      u.email AS user_email,
      u.student_id AS user_student_id,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', c.id,
              'habitId', c.habit_id,
              'checkInDate', to_char(c.check_in_date, 'YYYY-MM-DD'),
              'note', c.note,
              'moodScore', c.mood_score,
              'createdAt', c.created_at
            ) ORDER BY c.check_in_date DESC
          )
          FROM check_ins c
          WHERE c.habit_id = h.id
        ),
        '[]'::json
      ) AS check_ins,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object('id', t.id, 'name', t.name)
            ORDER BY t.name ASC
          )
          FROM habit_tags ht
          INNER JOIN tags t ON t.id = ht.tag_id
          WHERE ht.habit_id = h.id
        ),
        '[]'::json
      ) AS tags
    FROM habits h
    INNER JOIN users u ON u.id = h.user_id
    WHERE h.id = $1
  `;

  const res = await pool.query(sql, [id]);
  return mapHabitRow(res.rows[0]);
}

export async function create(habit) {
  const sql = `
    INSERT INTO habits (
      user_id, title, description, category, frequency, status,
      target_per_week, current_streak, best_streak, start_date
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING
      id, user_id, title, description, category, frequency, status,
      target_per_week, current_streak, best_streak,
      to_char(start_date, 'YYYY-MM-DD') AS start_date,
      created_at, updated_at
  `;

  const params = [
    habit.userId || DEFAULT_USER_ID,
    habit.title,
    habit.description || '',
    habit.category,
    habit.frequency,
    habit.status,
    habit.targetPerWeek,
    habit.currentStreak,
    habit.bestStreak,
    habit.startDate,
  ];

  const res = await pool.query(sql, params);
  return mapHabitRow(res.rows[0]);
}

export async function update(id, data) {
  const sql = `
    UPDATE habits
    SET
      title = $1,
      description = $2,
      category = $3,
      frequency = $4,
      status = $5,
      target_per_week = $6,
      current_streak = $7,
      best_streak = $8,
      start_date = $9,
      updated_at = now()
    WHERE id = $10
    RETURNING
      id, user_id, title, description, category, frequency, status,
      target_per_week, current_streak, best_streak,
      to_char(start_date, 'YYYY-MM-DD') AS start_date,
      created_at, updated_at
  `;

  const params = [
    data.title,
    data.description || '',
    data.category,
    data.frequency,
    data.status,
    data.targetPerWeek,
    data.currentStreak,
    data.bestStreak,
    data.startDate,
    id,
  ];

  const res = await pool.query(sql, params);
  return mapHabitRow(res.rows[0]);
}

export async function remove(id) {
  const res = await pool.query('DELETE FROM habits WHERE id = $1 RETURNING id', [id]);
  return res.rowCount > 0;
}

export async function getSummaryStats() {
  const sql = `
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'active')::int AS active_count,
      COALESCE(MAX(best_streak), 0)::int AS longest_streak,
      COUNT(DISTINCT category)::int AS categories_count
    FROM habits
  `;
  const res = await pool.query(sql);
  const row = res.rows[0] || {};
  return {
    total: row.total ?? 0,
    activeCount: row.active_count ?? 0,
    longestStreak: row.longest_streak ?? 0,
    categoriesCount: row.categories_count ?? 0,
  };
}
