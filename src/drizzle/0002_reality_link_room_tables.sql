DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE profile (
  id INTEGER PRIMARY KEY,
  nickname TEXT NOT NULL DEFAULT '',
  char_name TEXT NOT NULL DEFAULT '小暖',
  room_name TEXT NOT NULL DEFAULT '星星小屋',
  onboarded INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  affection INTEGER NOT NULL DEFAULT 0,
  snacks INTEGER NOT NULL DEFAULT 0,
  total_stars INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT NOT NULL DEFAULT '',
  dialogue_count INTEGER NOT NULL DEFAULT 0,
  demo_loaded INTEGER NOT NULL DEFAULT 0,
  demo_points INTEGER NOT NULL DEFAULT 0,
  demo_affection INTEGER NOT NULL DEFAULT 0,
  demo_stars INTEGER NOT NULL DEFAULT 0,
  demo_snacks INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE chores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 10,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE todos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  time_text TEXT NOT NULL DEFAULT '08:00',
  kind TEXT NOT NULL DEFAULT '药',
  note TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  last_done_date TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  points_delta INTEGER NOT NULL DEFAULT 0,
  affection_delta INTEGER NOT NULL DEFAULT 0,
  date_key TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE decor (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  decor_key TEXT NOT NULL UNIQUE,
  owned_at INTEGER NOT NULL
);
