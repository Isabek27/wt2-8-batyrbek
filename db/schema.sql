-- Assignment 3: Habit Tracker (Variant 8) PostgreSQL Schema
-- Includes 1:N relationships (users -> habits -> check_ins),
-- M:N relationship (habits <-> tags via habit_tags),
-- and persistent external API cache table (api_cache).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS api_cache CASCADE;
DROP TABLE IF EXISTS habit_tags CASCADE;
DROP TABLE IF EXISTS tags CASCADE;
DROP TABLE IF EXISTS check_ins CASCADE;
DROP TABLE IF EXISTS habits CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE,
  student_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 100),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  category text NOT NULL CHECK (category IN ('health', 'fitness', 'mindfulness', 'learning', 'sleep', 'productivity')),
  frequency text NOT NULL CHECK (frequency IN ('daily', 'weekdays', 'weekly')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  target_per_week integer NOT NULL CHECK (target_per_week BETWEEN 1 AND 7),
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0 AND current_streak <= 3650),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= current_streak AND best_streak <= 3650),
  start_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id uuid NOT NULL REFERENCES habits(id) ON DELETE RESTRICT,
  check_in_date date NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
  mood_score integer CHECK (mood_score IS NULL OR mood_score BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_check_ins_habit_date UNIQUE (habit_id, check_in_date)
);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) BETWEEN 2 AND 30),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE habit_tags (
  habit_id uuid NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (habit_id, tag_id)
);

-- Bonus: PostgreSQL cache for external API responses that survives server restarts
CREATE TABLE api_cache (
  cache_key text PRIMARY KEY,
  payload jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- Unique case-insensitive habit title
CREATE UNIQUE INDEX idx_habits_title_lower_unique ON habits (lower(trim(title)));

-- Indexes on every foreign key
CREATE INDEX idx_habits_user_id ON habits (user_id);
CREATE INDEX idx_check_ins_habit_id ON check_ins (habit_id);
CREATE INDEX idx_habit_tags_habit_id ON habit_tags (habit_id);
CREATE INDEX idx_habit_tags_tag_id ON habit_tags (tag_id);

-- Indexes on search and filter columns
CREATE INDEX idx_habits_title_search ON habits (lower(title));
CREATE INDEX idx_habits_category ON habits (category);
CREATE INDEX idx_check_ins_date ON check_ins (check_in_date);
