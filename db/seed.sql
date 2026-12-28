-- Assignment 3: Seed data for Variant 8 (Habit Tracker)
-- Personal element: Batyrbek Isabek (Student ID: 254085, Group SE-2524)

INSERT INTO users (id, full_name, email, student_id) VALUES
  ('11111111-1111-4111-8111-000000254085', 'Batyrbek Isabek', '254085@astanait.edu.kz', '254085'),
  ('11111111-1111-4111-8111-000000000002', 'Amina Nurpeisova', 'amina.n@example.com', '254012'),
  ('11111111-1111-4111-8111-000000000003', 'Daniyar Alimov', 'daniyar.a@example.com', '254034'),
  ('11111111-1111-4111-8111-000000000004', 'Madina Serik', 'madina.s@example.com', '254056'),
  ('11111111-1111-4111-8111-000000000005', 'Timur Kassymov', 'timur.k@example.com', '254078');

-- 10 realistic habits in the main table
INSERT INTO habits (
  id, user_id, title, description, category, frequency, status,
  target_per_week, current_streak, best_streak, start_date
) VALUES
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000001',
    '11111111-1111-4111-8111-000000254085',
    'Consistent 7.5h Sleep Cycle (Batyrbek Isabek 254085)',
    'Sleep 5 complete 90-minute cycles every night and wake up at 07:00.',
    'sleep', 'daily', 'active', 7, 14, 21, '2026-11-01'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000002',
    '11111111-1111-4111-8111-000000254085',
    'Morning 5km Run',
    'Light aerobic run around the park before morning classes.',
    'fitness', 'weekdays', 'active', 5, 6, 15, '2026-11-05'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000003',
    '11111111-1111-4111-8111-000000254085',
    'No Screens 45 Min Before Bed',
    'Put phone on Do Not Disturb to lower sleep onset latency under 15 minutes.',
    'sleep', 'daily', 'active', 7, 9, 12, '2026-11-10'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000004',
    '11111111-1111-4111-8111-000000000002',
    'Drink 2.5L Water Daily',
    'Keep a reusable bottle at the desk and refill four times a day.',
    'health', 'daily', 'active', 7, 18, 30, '2026-10-15'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000005',
    '11111111-1111-4111-8111-000000000002',
    'Read 25 Pages of Technical Docs',
    'Study PostgreSQL, Node.js, and backend architecture documentation.',
    'learning', 'weekdays', 'active', 5, 4, 11, '2026-11-12'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000006',
    '11111111-1111-4111-8111-000000000003',
    '10-Minute Evening Meditation',
    'Guided breathing exercise to calm down after coding sessions.',
    'mindfulness', 'daily', 'active', 6, 5, 10, '2026-11-18'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000007',
    '11111111-1111-4111-8111-000000000003',
    'Deep Work 90-Minute Block',
    'Single-task focus session with zero notifications each morning.',
    'productivity', 'weekdays', 'active', 5, 7, 14, '2026-11-20'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000008',
    '11111111-1111-4111-8111-000000000004',
    'Weekly Meal Prep Sunday',
    'Prepare balanced lunches for the university week ahead.',
    'health', 'weekly', 'paused', 1, 2, 6, '2026-10-25'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000009',
    '11111111-1111-4111-8111-000000000004',
    'Evening Stretching Routine',
    '15 minutes of mobility work for back and shoulders.',
    'fitness', 'daily', 'active', 6, 3, 9, '2026-11-22'
  ),
  (
    'a1b2c3d4-1001-4a8b-9c01-000000000010',
    '11111111-1111-4111-8111-000000000005',
    'Daily Gratitude Journal',
    'Write three concise notes about progress made during the day.',
    'mindfulness', 'daily', 'archived', 5, 0, 12, '2026-10-01'
  );

-- 12 check-ins across habits (>= 5 rows)
INSERT INTO check_ins (id, habit_id, check_in_date, note, mood_score) VALUES
  ('22222222-2222-4222-8222-000000000001', 'a1b2c3d4-1001-4a8b-9c01-000000000001', '2026-12-24', 'Slept 23:15 to 07:00, felt rested', 5),
  ('22222222-2222-4222-8222-000000000002', 'a1b2c3d4-1001-4a8b-9c01-000000000001', '2026-12-25', 'Full 5 cycles completed', 5),
  ('22222222-2222-4222-8222-000000000003', 'a1b2c3d4-1001-4a8b-9c01-000000000001', '2026-12-26', 'Woke up right before alarm', 4),
  ('22222222-2222-4222-8222-000000000004', 'a1b2c3d4-1001-4a8b-9c01-000000000002', '2026-12-25', 'Cold morning 5km pace 5:20', 4),
  ('22222222-2222-4222-8222-000000000005', 'a1b2c3d4-1001-4a8b-9c01-000000000002', '2026-12-26', 'Steady recovery jog', 5),
  ('22222222-2222-4222-8222-000000000006', 'a1b2c3d4-1001-4a8b-9c01-000000000003', '2026-12-25', 'Read paper book instead of phone', 5),
  ('22222222-2222-4222-8222-000000000007', 'a1b2c3d4-1001-4a8b-9c01-000000000004', '2026-12-25', 'Hit 2.6L water target', 4),
  ('22222222-2222-4222-8222-000000000008', 'a1b2c3d4-1001-4a8b-9c01-000000000004', '2026-12-26', 'Hydrated all day', 5),
  ('22222222-2222-4222-8222-000000000009', 'a1b2c3d4-1001-4a8b-9c01-000000000005', '2026-12-26', 'Reviewed PostgreSQL JOINs and indexes', 4),
  ('22222222-2222-4222-8222-000000000010', 'a1b2c3d4-1001-4a8b-9c01-000000000006', '2026-12-26', 'Calm 10-minute session', 4),
  ('22222222-2222-4222-8222-000000000011', 'a1b2c3d4-1001-4a8b-9c01-000000000007', '2026-12-26', 'Finished database schema without distractions', 5),
  ('22222222-2222-4222-8222-000000000012', 'a1b2c3d4-1001-4a8b-9c01-000000000009', '2026-12-26', 'Full upper-back mobility routine', 4);

-- 5 tags (>= 5 rows)
INSERT INTO tags (id, name) VALUES
  ('33333333-3333-4333-8333-000000000001', 'morning'),
  ('33333333-3333-4333-8333-000000000002', 'evening'),
  ('33333333-3333-4333-8333-000000000003', 'energy'),
  ('33333333-3333-4333-8333-000000000004', 'focus'),
  ('33333333-3333-4333-8333-000000000005', 'recovery');

-- M:N habit_tags links (>= 5 rows)
INSERT INTO habit_tags (habit_id, tag_id) VALUES
  ('a1b2c3d4-1001-4a8b-9c01-000000000001', '33333333-3333-4333-8333-000000000002'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000001', '33333333-3333-4333-8333-000000000005'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000002', '33333333-3333-4333-8333-000000000001'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000002', '33333333-3333-4333-8333-000000000003'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000003', '33333333-3333-4333-8333-000000000002'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000003', '33333333-3333-4333-8333-000000000005'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000005', '33333333-3333-4333-8333-000000000004'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000007', '33333333-3333-4333-8333-000000000001'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000007', '33333333-3333-4333-8333-000000000004'),
  ('a1b2c3d4-1001-4a8b-9c01-000000000009', '33333333-3333-4333-8333-000000000005');
