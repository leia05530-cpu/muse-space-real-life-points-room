import { defineAction, z, type ActionsModule, type Ctx, type SpaceDb } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

export const DECOR_CATALOG: Record<string, { name: string; price: number }> = {
  star_lights: { name: "星星灯串", price: 60 },
  plant: { name: "窗边盆栽", price: 40 },
  bookshelf: { name: "小书架", price: 90 },
  cat: { name: "猫窝与小猫", price: 150 },
  lamp: { name: "落地暖灯", price: 80 },
  painting: { name: "星空挂画", price: 70 },
  rug: { name: "云朵地毯", price: 100 },
  piano: { name: "迷你钢琴", price: 260 },
};
const SNACK_PRICE = 20;

type Db = SpaceDb<typeof schema>;
type ProfileRow = typeof schema.profile.$inferSelect;

async function ensureProfile(db: Db): Promise<ProfileRow> {
  const rows = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
  const existing = rows[0];
  if (existing) return existing;
  const [created] = await db.insert(schema.profile).values({ id: 1 }).returning();
  if (!created) throw new Error("初始化失败，请重试");
  return created;
}

async function patchProfile(db: Db, patch: Partial<ProfileRow>) {
  await db.update(schema.profile).set(patch).where(eq(schema.profile.id, 1));
}

async function addLog(
  db: Db,
  kind: string,
  label: string,
  pointsDelta: number,
  affectionDelta: number,
  dateKey: string,
  isDemo = 0,
) {
  await db.insert(schema.logs).values({ kind, label, pointsDelta, affectionDelta, dateKey, isDemo });
}

function yesterdayKey(dateKey: string): string {
  const [y = 1970, m = 1, d = 1] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d - 1);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

const profileShape = z.object({
  nickname: z.string(),
  charName: z.string(),
  roomName: z.string(),
  onboarded: z.boolean(),
  points: z.number(),
  affection: z.number(),
  snacks: z.number(),
  totalStars: z.number(),
  streakDays: z.number(),
  dialogueCount: z.number(),
  demoLoaded: z.boolean(),
});

const stateResponse = z.object({
  profile: profileShape,
  chores: z.array(z.object({ id: z.number(), name: z.string(), points: z.number(), isDemo: z.boolean() })),
  todos: z.array(
    z.object({ id: z.number(), title: z.string(), done: z.boolean(), isDemo: z.boolean() }),
  ),
  reminders: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      timeText: z.string(),
      kind: z.string(),
      note: z.string(),
      enabled: z.boolean(),
      lastDoneDate: z.string(),
      isDemo: z.boolean(),
    }),
  ),
  logs: z.array(
    z.object({
      id: z.number(),
      kind: z.string(),
      label: z.string(),
      pointsDelta: z.number(),
      affectionDelta: z.number(),
      dateKey: z.string(),
      createdAt: z.string(),
    }),
  ),
  decorOwned: z.array(z.string()),
});

async function loadState(ctx: Ctx): Promise<z.infer<typeof stateResponse>> {
  const db = ctx.db<typeof schema>();
  const p = await ensureProfile(db);
  const choreRows = await db.select().from(schema.chores).orderBy(asc(schema.chores.id));
  const todoRows = await db.select().from(schema.todos).orderBy(asc(schema.todos.done), desc(schema.todos.id));
  const reminderRows = await db.select().from(schema.reminders).orderBy(asc(schema.reminders.timeText));
  const logRows = await db.select().from(schema.logs).orderBy(desc(schema.logs.id)).limit(60);
  const decorRows = await db.select().from(schema.decor);
  return {
    profile: {
      nickname: p.nickname,
      charName: p.charName,
      roomName: p.roomName,
      onboarded: p.onboarded === 1,
      points: p.points,
      affection: p.affection,
      snacks: p.snacks,
      totalStars: p.totalStars,
      streakDays: p.streakDays,
      dialogueCount: p.dialogueCount,
      demoLoaded: p.demoLoaded === 1,
    },
    chores: choreRows.map((c) => ({ id: c.id, name: c.name, points: c.points, isDemo: c.isDemo === 1 })),
    todos: todoRows.map((t) => ({ id: t.id, title: t.title, done: t.done === 1, isDemo: t.isDemo === 1 })),
    reminders: reminderRows.map((r) => ({
      id: r.id,
      name: r.name,
      timeText: r.timeText,
      kind: r.kind,
      note: r.note,
      enabled: r.enabled === 1,
      lastDoneDate: r.lastDoneDate,
      isDemo: r.isDemo === 1,
    })),
    logs: logRows.map((l) => ({
      id: l.id,
      kind: l.kind,
      label: l.label,
      pointsDelta: l.pointsDelta,
      affectionDelta: l.affectionDelta,
      dateKey: l.dateKey,
      createdAt: l.createdAt.toISOString(),
    })),
    decorOwned: decorRows.map((d) => d.decorKey),
  };
}

const okResponse = z.object({ ok: z.boolean(), message: z.string() });
const dateKeyField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const Actions = {
  getState: defineAction({
    description: "读取房间全部状态：资料、积分好感、家务、待办、提醒、流水与已拥有的装饰。",
    request: z.object({}),
    response: stateResponse,
    async handler(ctx) {
      return loadState(ctx);
    },
  }),

  saveProfile: defineAction({
    description: "保存昵称、陪伴角色名与房间名，并标记完成首次引导。",
    request: z.object({
      nickname: z.string().trim().max(20),
      charName: z.string().trim().min(1, "给角色起个名字吧").max(12),
      roomName: z.string().trim().min(1, "给房间起个名字吧").max(16),
    }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureProfile(db);
      await patchProfile(db, {
        nickname: args.nickname,
        charName: args.charName,
        roomName: args.roomName,
        onboarded: 1,
      });
      ctx.invalidateQueries();
      return { ok: true, message: "资料已保存" };
    },
  }),

  skipOnboarding: defineAction({
    description: "跳过首次引导，之后可在房间页底部补填资料。",
    request: z.object({}),
    response: okResponse,
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await ensureProfile(db);
      await patchProfile(db, { onboarded: 1 });
      ctx.invalidateQueries();
      return { ok: true, message: "已跳过" };
    },
  }),

  loadDemo: defineAction({
    description: "载入带「示例」标记的家务、待办、提醒与演示积分，之后可一键清空。",
    request: z.object({ dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      if (p.demoLoaded === 1) return { ok: false, message: "示例已经载入过了" };
      const demoChores = [
        { name: "[示例] 擦厨房台面", points: 15 },
        { name: "[示例] 拖地", points: 25 },
        { name: "[示例] 洗碗", points: 10 },
        { name: "[示例] 整理书桌", points: 15 },
        { name: "[示例] 倒垃圾", points: 5 },
      ];
      for (const c of demoChores) await db.insert(schema.chores).values({ ...c, isDemo: 1 });
      const demoTodos = ["[示例] 回复一封重要邮件", "[示例] 买牛奶和鸡蛋", "[示例] 给绿植浇水"];
      for (const title of demoTodos) await db.insert(schema.todos).values({ title, isDemo: 1 });
      await db.insert(schema.reminders).values([
        { name: "[示例] 维生素", timeText: "08:30", kind: "药", note: "饭后吃", isDemo: 1 },
        { name: "[示例] 晚间拉伸", timeText: "21:30", kind: "日程", note: "十分钟就好", isDemo: 1 },
      ]);
      await patchProfile(db, {
        onboarded: 1,
        demoLoaded: 1,
        points: p.points + 120,
        affection: p.affection + 35,
        totalStars: p.totalStars + 14,
        snacks: p.snacks + 2,
        demoPoints: 120,
        demoAffection: 35,
        demoStars: 14,
        demoSnacks: 2,
      });
      await addLog(db, "demo", "[示例] 载入示例，星星墙先亮起来看看", 120, 35, args.dateKey, 1);
      ctx.invalidateQueries();
      return { ok: true, message: "示例已载入，看懂后可在房间页底部一键清空" };
    },
  }),

  clearDemo: defineAction({
    description: "清空全部示例数据并收回示例赠送的积分、好感、星星与零食券，不影响自己的记录。",
    request: z.object({}),
    response: okResponse,
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      await db.delete(schema.chores).where(eq(schema.chores.isDemo, 1));
      await db.delete(schema.todos).where(eq(schema.todos.isDemo, 1));
      await db.delete(schema.reminders).where(eq(schema.reminders.isDemo, 1));
      await db.delete(schema.logs).where(eq(schema.logs.isDemo, 1));
      await patchProfile(db, {
        demoLoaded: 0,
        points: Math.max(0, p.points - p.demoPoints),
        affection: Math.max(0, p.affection - p.demoAffection),
        totalStars: Math.max(0, p.totalStars - p.demoStars),
        snacks: Math.max(0, p.snacks - p.demoSnacks),
        demoPoints: 0,
        demoAffection: 0,
        demoStars: 0,
        demoSnacks: 0,
      });
      ctx.invalidateQueries();
      return { ok: true, message: "示例已清空" };
    },
  }),

  addChore: defineAction({
    description: "新增一项家务并设定完成可得的积分。",
    request: z.object({
      name: z.string().trim().min(1, "写一下要打扫什么").max(30),
      points: z.number().int().min(1).max(100),
    }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureProfile(db);
      await db.insert(schema.chores).values({ name: args.name, points: args.points });
      ctx.invalidateQueries();
      return { ok: true, message: "家务已加入清单" };
    },
  }),

  deleteChore: defineAction({
    description: "删除一项家务。",
    request: z.object({ id: z.number().int() }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.chores).where(eq(schema.chores.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, message: "已删除" };
    },
  }),

  completeChore: defineAction({
    description: "完成一项家务：获得积分、点亮星星，并更新连续打扫天数。",
    request: z.object({ id: z.number().int(), dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      const rows = await db.select().from(schema.chores).where(eq(schema.chores.id, args.id));
      const chore = rows[0];
      if (!chore) return { ok: false, message: "这项家务不存在了" };
      const stars = Math.max(1, Math.round(chore.points / 10));
      let streak = p.streakDays;
      if (p.lastActiveDate !== args.dateKey) {
        streak = p.lastActiveDate === yesterdayKey(args.dateKey) ? p.streakDays + 1 : 1;
      }
      await patchProfile(db, {
        points: p.points + chore.points,
        totalStars: p.totalStars + stars,
        affection: p.affection + 1,
        streakDays: streak,
        lastActiveDate: args.dateKey,
      });
      await addLog(db, "chore", `打扫：${chore.name}（星星 +${stars}）`, chore.points, 1, args.dateKey);
      ctx.invalidateQueries();
      return { ok: true, message: `+${chore.points} 积分，星星墙亮了 ${stars} 颗` };
    },
  }),

  addTodo: defineAction({
    description: "新增一条待办，完成它可以得到一张零食券喂给角色。",
    request: z.object({ title: z.string().trim().min(1, "写一下要做什么").max(60) }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureProfile(db);
      await db.insert(schema.todos).values({ title: args.title });
      ctx.invalidateQueries();
      return { ok: true, message: "待办已加入" };
    },
  }),

  completeTodo: defineAction({
    description: "完成一条待办：得到一张零食券，好感小幅上升。",
    request: z.object({ id: z.number().int(), dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      const rows = await db.select().from(schema.todos).where(eq(schema.todos.id, args.id));
      const todo = rows[0];
      if (!todo) return { ok: false, message: "这条待办不存在了" };
      if (todo.done === 1) return { ok: false, message: "已经完成过了" };
      await db
        .update(schema.todos)
        .set({ done: 1, doneAt: new Date() })
        .where(eq(schema.todos.id, args.id));
      await patchProfile(db, { snacks: p.snacks + 1, affection: p.affection + 2 });
      await addLog(db, "todo", `完成待办：${todo.title}（零食券 +1）`, 0, 2, args.dateKey);
      ctx.invalidateQueries();
      return { ok: true, message: "零食券 +1，去喂给她吧" };
    },
  }),

  reopenTodo: defineAction({
    description: "把一条已完成的待办恢复为未完成（不收回已得的零食券）。",
    request: z.object({ id: z.number().int() }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.update(schema.todos).set({ done: 0, doneAt: null }).where(eq(schema.todos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, message: "已恢复为未完成" };
    },
  }),

  deleteTodo: defineAction({
    description: "删除一条待办。",
    request: z.object({ id: z.number().int() }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.todos).where(eq(schema.todos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, message: "已删除" };
    },
  }),

  addReminder: defineAction({
    description: "新增一条吃药或日程提醒（名称、时间、备注）。",
    request: z.object({
      name: z.string().trim().min(1, "写一下要提醒什么").max(30),
      timeText: z.string().regex(/^\d{2}:\d{2}$/, "选一下时间"),
      kind: z.enum(["药", "日程"]),
      note: z.string().trim().max(60),
    }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureProfile(db);
      await db.insert(schema.reminders).values(args);
      ctx.invalidateQueries();
      return { ok: true, message: "提醒已设好" };
    },
  }),

  toggleReminder: defineAction({
    description: "启用或停用一条提醒。",
    request: z.object({ id: z.number().int(), enabled: z.boolean() }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.reminders)
        .set({ enabled: args.enabled ? 1 : 0 })
        .where(eq(schema.reminders.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, message: args.enabled ? "提醒已启用" : "提醒已停用" };
    },
  }),

  deleteReminder: defineAction({
    description: "删除一条提醒。",
    request: z.object({ id: z.number().int() }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.reminders).where(eq(schema.reminders.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, message: "已删除" };
    },
  }),

  confirmReminder: defineAction({
    description: "确认今天已吃药或已完成日程：获得积分与好感，同一天不重复计分。",
    request: z.object({ id: z.number().int(), dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      const rows = await db.select().from(schema.reminders).where(eq(schema.reminders.id, args.id));
      const r = rows[0];
      if (!r) return { ok: false, message: "这条提醒不存在了" };
      if (r.lastDoneDate === args.dateKey) return { ok: false, message: "今天已经确认过了" };
      await db
        .update(schema.reminders)
        .set({ lastDoneDate: args.dateKey })
        .where(eq(schema.reminders.id, args.id));
      await patchProfile(db, { points: p.points + 5, affection: p.affection + 1 });
      await addLog(
        db,
        "reminder",
        r.kind === "药" ? `已吃药：${r.name}` : `已完成日程：${r.name}`,
        5,
        1,
        args.dateKey,
      );
      ctx.invalidateQueries();
      return { ok: true, message: "确认收到，+5 积分" };
    },
  }),

  feedSnack: defineAction({
    description: "用一张零食券喂角色，好感上升。",
    request: z.object({ dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      if (p.snacks < 1) return { ok: false, message: "没有零食券了，完成待办或用积分兑换" };
      await patchProfile(db, { snacks: p.snacks - 1, affection: p.affection + 5 });
      await addLog(db, "feed", `喂了${p.charName}一份零食`, 0, 5, args.dateKey);
      ctx.invalidateQueries();
      return { ok: true, message: "她吃得很开心，好感 +5" };
    },
  }),

  buySnack: defineAction({
    description: "用积分兑换一张零食券。",
    request: z.object({ dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      if (p.points < SNACK_PRICE) return { ok: false, message: `积分不够，零食券要 ${SNACK_PRICE} 积分` };
      await patchProfile(db, { points: p.points - SNACK_PRICE, snacks: p.snacks + 1 });
      await addLog(db, "shop", "兑换零食券 ×1", -SNACK_PRICE, 0, args.dateKey);
      ctx.invalidateQueries();
      return { ok: true, message: "零食券 +1" };
    },
  }),

  buyDecor: defineAction({
    description: "用积分购买一件房间装饰，买下后立刻出现在房间里。",
    request: z.object({ key: z.string().min(1), dateKey: dateKeyField }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      const item = DECOR_CATALOG[args.key];
      if (!item) return { ok: false, message: "这件装饰不存在" };
      const owned = await db.select().from(schema.decor).where(eq(schema.decor.decorKey, args.key));
      if (owned.length > 0) return { ok: false, message: "已经拥有了" };
      if (p.points < item.price) return { ok: false, message: `积分不够，还差 ${item.price - p.points}` };
      await db.insert(schema.decor).values({ decorKey: args.key });
      await patchProfile(db, { points: p.points - item.price, affection: p.affection + 3 });
      await addLog(db, "shop", `买下装饰：${item.name}`, -item.price, 3, args.dateKey);
      ctx.invalidateQueries();
      return { ok: true, message: `${item.name} 已摆进房间` };
    },
  }),

  dialogueChoice: defineAction({
    description: "记录一次恋爱游戏风对话选择，按选项增减好感并推进剧情计数。",
    request: z.object({
      label: z.string().trim().min(1).max(80),
      affectionDelta: z.number().int().min(-2).max(6),
      dateKey: dateKeyField,
    }),
    response: okResponse,
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const p = await ensureProfile(db);
      await patchProfile(db, {
        affection: Math.max(0, p.affection + args.affectionDelta),
        dialogueCount: p.dialogueCount + 1,
      });
      await addLog(db, "dialogue", `对话：${args.label}`, 0, args.affectionDelta, args.dateKey);
      ctx.invalidateQueries();
      return {
        ok: true,
        message: args.affectionDelta > 0 ? `好感 +${args.affectionDelta}` : "她若有所思地看着你",
      };
    },
  }),

  resetAll: defineAction({
    description: "清空全部数据回到最初状态（资料、积分、清单、装饰与流水）。",
    request: z.object({}),
    response: okResponse,
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.chores);
      await db.delete(schema.todos);
      await db.delete(schema.reminders);
      await db.delete(schema.logs);
      await db.delete(schema.decor);
      await db.delete(schema.profile);
      await ensureProfile(db);
      ctx.invalidateQueries();
      return { ok: true, message: "已全部重置" };
    },
  }),
} satisfies ActionsModule;
