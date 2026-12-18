import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  charName: text("char_name").notNull().default("小暖"),
  roomName: text("room_name").notNull().default("星星小屋"),
  onboarded: integer("onboarded").notNull().default(0),
  points: integer("points").notNull().default(0),
  affection: integer("affection").notNull().default(0),
  snacks: integer("snacks").notNull().default(0),
  totalStars: integer("total_stars").notNull().default(0),
  streakDays: integer("streak_days").notNull().default(0),
  lastActiveDate: text("last_active_date").notNull().default(""),
  dialogueCount: integer("dialogue_count").notNull().default(0),
  demoLoaded: integer("demo_loaded").notNull().default(0),
  demoPoints: integer("demo_points").notNull().default(0),
  demoAffection: integer("demo_affection").notNull().default(0),
  demoStars: integer("demo_stars").notNull().default(0),
  demoSnacks: integer("demo_snacks").notNull().default(0),
});

export const chores = sqliteTable("chores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  points: integer("points").notNull().default(10),
  isDemo: integer("is_demo").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const todos = sqliteTable("todos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  done: integer("done").notNull().default(0),
  doneAt: integer("done_at", { mode: "timestamp_ms" }),
  isDemo: integer("is_demo").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const reminders = sqliteTable("reminders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  timeText: text("time_text").notNull().default("08:00"),
  kind: text("kind").notNull().default("药"),
  note: text("note").notNull().default(""),
  enabled: integer("enabled").notNull().default(1),
  lastDoneDate: text("last_done_date").notNull().default(""),
  isDemo: integer("is_demo").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const logs = sqliteTable("logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  label: text("label").notNull(),
  pointsDelta: integer("points_delta").notNull().default(0),
  affectionDelta: integer("affection_delta").notNull().default(0),
  dateKey: text("date_key").notNull().default(""),
  isDemo: integer("is_demo").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const decor = sqliteTable("decor", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  decorKey: text("decor_key").notNull().unique(),
  ownedAt: integer("owned_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
