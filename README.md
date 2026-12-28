# Habit Tracker — Assignment 3: PostgreSQL & External API Integration

- **Student:** Batyrbek Isabek
- **Student ID:** 254085
- **Group:** SE-2524
- **Variant:** 8 — Habit Tracker (Sleep Cycles Calculator + Habits CRUD + Check-ins + Nager.Date Rest Days)
- **Course:** Web Technologies 2 (Back End), WT (B) 1208

## Overview

Assignment 3 replaces the JSON-file storage from Assignment 2 with a **PostgreSQL** relational database (using `pg` / `node-postgres` with parameterized queries), adds a two-table **transaction** for habit check-ins and streak updates, adds an aggregated **SQL report**, integrates the **Nager.Date Public Holidays API** (KZ rest days) with timeout + error mapping + two-tier caching (in-memory `Map` + PostgreSQL `api_cache` table), and provides a complete **Postman collection**. All Assignment 2 EJS pages and the Assignment 1 sleep-cycles calculator continue to work on top of PostgreSQL.

## ER Diagram (`R1`)

```mermaid
erDiagram
  users ||--o{ habits : "owns (1:N)"
  habits ||--o{ check_ins : "tracks (1:N)"
  habits ||--o{ habit_tags : "tagged (M:N)"
  tags ||--o{ habit_tags : "applied (M:N)"

  users {
    uuid id PK
    text full_name
    text email UK
    text student_id
    timestamptz created_at
  }

  habits {
    uuid id PK
    uuid user_id FK
    text title UK
    text description
    text category
    text frequency
    text status
    integer target_per_week
    integer current_streak
    integer best_streak
    date start_date
    timestamptz created_at
    timestamptz updated_at
  }

  check_ins {
    uuid id PK
    uuid habit_id FK
    date check_in_date
    text note
    integer mood_score
    timestamptz created_at
  }

  tags {
    uuid id PK
    text name UK
    timestamptz created_at
  }

  habit_tags {
    uuid habit_id PK,FK
    uuid tag_id PK,FK
    timestamptz created_at
  }
```

### `ON DELETE` Policy & Justification
- **`habits.user_id -> users(id) ON DELETE RESTRICT`:** Prevents accidentally deleting a user while they still own habits.
- **`check_ins.habit_id -> habits(id) ON DELETE RESTRICT`:** Protects historical check-in logs; attempting to delete a habit that has check-ins raises PostgreSQL `23503`, which the error handler maps to `409 Conflict`.
- **`habit_tags.habit_id -> habits(id)` & `habit_tags.tag_id -> tags(id) ON DELETE CASCADE`:** Removing a habit or tag automatically cleans up join rows in the M:N link table.

## Setup & Run (`R2`, `R3`)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your `DATABASE_URL`:
   ```bash
   cp .env.example .env
   ```
3. Create tables and seed data (runs `db/schema.sql` and `db/seed.sql`):
   ```bash
   npm run db:setup
   ```
4. Run unit & API tests:
   ```bash
   npm test
   ```
5. Start the server:
   ```bash
   npm start
   ```

### Environment Variables (`.env.example`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Express server port |
| `DATABASE_URL` | — | PostgreSQL connection string |
| `DB_SSL` | `false` | Set `true` for cloud PostgreSQL providers requiring SSL |
| `NAGER_API_BASE_URL` | `https://date.nager.at/api/v3` | Base URL for Nager.Date public holidays API |
| `EXTERNAL_API_TIMEOUT_MS` | `5000` | Fetch timeout in milliseconds (`AbortSignal.timeout`) |
| `EXTERNAL_CACHE_TTL_MS` | `600000` | Cache TTL in milliseconds (10 minutes) |

## JSON API Endpoints (`R5`)

| Method | Path | Query / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/habits` | `?q=&category=&sort=&order=&page=&limit=` (`limit <= 50`) | `200 { data, meta: { page, limit, total } }` | `400` |
| `GET` | `/api/habits/:id` | Optional `?include=external` | `200` habit with joined `user`, `checkIns`, `tags` (one SQL query) | `400`, `404` |
| `POST` | `/api/habits` | JSON body (`habitSchema`) | `201` created row + `Location: /api/habits/<id>` | `400`, `409` |
| `PUT` | `/api/habits/:id` | JSON body (all editable fields) | `200` updated row | `400`, `404`, `409` |
| `DELETE` | `/api/habits/:id` | — | `204` empty body | `400`, `404`, `409` |
| `GET` | `/api/habits/:id/check-ins` | — | `200` array of check-ins | `400`, `404` |
| `POST` | `/api/habits/:id/check-ins` | JSON `{ checkInDate, note?, moodScore? }` | `201 { checkIn, habit }` (transaction) | `400`, `404`, `409` |
| `GET` | `/api/reports/summary` | Optional `?from=YYYY-MM-DD&to=YYYY-MM-DD` | `200 { filters, rows }` | `400` |
| `GET` | `/api/external/holidays` | Optional `?country=KZ&year=2026` | `200` cleaned & cached KZ rest days | `400`, `404`, `502`, `504` |
| `GET` | `/api/calculate` | `?wakeUpTime=07:00&fallAsleepMin=15` | `200` sleep cycles calculation | `400` |

## Transaction (`R6`)
`POST /api/habits/:id/check-ins` (`models/checkins.repository.js`) runs `BEGIN` / `COMMIT` / `ROLLBACK` on one dedicated pool client:
1. Locks the parent habit row with `SELECT id, current_streak, best_streak FROM habits WHERE id = $1 FOR UPDATE`.
2. Inserts the check-in into `check_ins`.
3. Increments `current_streak` and updates `best_streak` on `habits`.
If any step fails (for example duplicate `(habit_id, check_in_date)` `23505` or invalid constraint), `ROLLBACK` executes and neither table is modified.

## Report SQL Query (`R7`)
Used by `GET /api/reports/summary`:
```sql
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
ORDER BY total_check_ins DESC, u.full_name ASC, h.category ASC;
```

## External API Integration (`R8`)
- **Provider:** Nager.Date Public Holidays (`GET /api/v3/PublicHolidays/{year}/{country}`), used as **rest days** in Habit Tracker.
- **Safety:** Input validated before calling (`400`), `AbortSignal.timeout(5000)` (`504`), non-OK/invalid JSON mapped to `404` or `502`.
- **Cleaned fields & computed values:** Returns only `{ date, name, localName, global, types }` plus server-computed `totalRestDays`, `upcomingRestDaysCount`, and `nextRestDay`.
- **Enrichment on read:** `GET /api/habits/:id?include=external` and the EJS habit details page (`/habits/:id`) display the next KZ rest day.
- **Two-tier cache (Bonus):** 10-minute in-memory `Map` + PostgreSQL `api_cache` table that survives server restarts.

## Postman Collection (`R9`)
Import both files from `postman/` into Postman:
- `postman/habit-tracker.postman_collection.json`
- `postman/habit-tracker.postman_environment.json`

## Decisions
1. **Why `pg` (node-postgres) instead of Sequelize:** Writing parameterized SQL (`$1, $2`) directly gives full control over single-query JOINs with `json_agg`, `SELECT ... FOR UPDATE` row locks, and `GROUP BY` aggregate reports without ORM magic or hidden N+1 queries.
2. **PostgreSQL error mapping:** Database errors (`23505`, `23503`, `23514`, `22P02`) are logged on the server and translated into clean `400`/`409` responses so raw SQL details never leak to clients.
3. **Strict `ORDER BY` whitelist:** Because SQL parameters cannot bind column identifiers, sort fields are mapped through `SORT_COLUMN_WHITELIST` to prevent SQL injection.
