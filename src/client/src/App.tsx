import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();
type State = ApiResponse<typeof api, "getState">;
type Profile = State["profile"];

function todayKey(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const LEVELS = [
  { at: 0, name: "初识" },
  { at: 20, name: "熟悉" },
  { at: 50, name: "心动" },
  { at: 100, name: "亲密" },
  { at: 200, name: "恋人" },
  { at: 350, name: "灵魂伴侣" },
];
function levelOf(affection: number) {
  let cur = LEVELS[0] ?? { at: 0, name: "初识" };
  let next: (typeof LEVELS)[number] | null = null;
  for (const lv of LEVELS) {
    if (affection >= lv.at) cur = lv;
    else if (!next) next = lv;
  }
  const pct = next ? Math.min(100, ((affection - cur.at) / (next.at - cur.at)) * 100) : 100;
  return { cur, next, pct };
}

const DECOR_SHOP = [
  { key: "plant", name: "窗边盆栽", price: 40, desc: "给窗台添一点绿" },
  { key: "star_lights", name: "星星灯串", price: 60, desc: "墙顶挂满小星星" },
  { key: "painting", name: "星空挂画", price: 70, desc: "把夜空挂上墙" },
  { key: "lamp", name: "落地暖灯", price: 80, desc: "房间一下子暖起来" },
  { key: "bookshelf", name: "小书架", price: 90, desc: "她爱看的书都有地方放" },
  { key: "rug", name: "云朵地毯", price: 100, desc: "踩上去软乎乎" },
  { key: "cat", name: "猫窝与小猫", price: 150, desc: "多一位毛茸茸室友" },
  { key: "piano", name: "迷你钢琴", price: 260, desc: "她会弹给你听" },
];

const CHORE_PRESETS = [
  { name: "洗碗", points: 10 },
  { name: "拖地", points: 25 },
  { name: "擦桌子", points: 10 },
  { name: "倒垃圾", points: 5 },
  { name: "洗衣服", points: 20 },
  { name: "整理衣柜", points: 30 },
  { name: "打扫卫生间", points: 30 },
  { name: "擦窗户", points: 20 },
];

type Scene = {
  min: number;
  scene: string;
  line: string;
  options: { text: string; delta: number; reply: string }[];
};
const SCENES: Scene[] = [
  {
    min: 0,
    scene: "傍晚，房间的灯刚亮起来。她抱着靠垫坐在窗边，看你把打扫工具放回原位。",
    line: "「今天也辛苦啦。房间亮晶晶的，我的心情也跟着亮起来了。」",
    options: [
      { text: "「为了让你住得舒服嘛。」", delta: 4, reply: "她把脸埋进靠垫，只露出红红的耳朵。「……这种话，要看着我说才算数。」" },
      { text: "「顺手的事，不用谢。」", delta: 1, reply: "「顺手也好，我都记在小本子上了。」她认真地点点头。" },
      { text: "「那今晚的碗你洗？」", delta: -1, reply: "她鼓起脸颊。「我、我可是负责让星星发光的人！……好吧，下次我陪你一起洗。」" },
    ],
  },
  {
    min: 0,
    scene: "她趴在地毯上翻一本旧相册，忽然抬头看你。",
    line: "「你说，星星墙满的那天，我们许什么愿好呢？」",
    options: [
      { text: "「愿每天都像今天一样平静。」", delta: 3, reply: "「平静又闪闪发光的日子。」她把这句话写在相册边上。" },
      { text: "「愿你永远陪我打扫。」", delta: 2, reply: "她笑出声。「那我得先学会不把灰尘藏到地毯下面。」" },
      { text: "「愿望说出来就不灵了。」", delta: 0, reply: "「也是。」她合上相册，「那就偷偷许，许两个。」" },
    ],
  },
  {
    min: 20,
    scene: "下雨的午后，窗玻璃上全是水珠。她端来两杯热茶，在你旁边坐下。",
    line: "「雨声好催眠……你今天的待办，都做完了吗？」",
    options: [
      { text: "「做完了，所以来陪你听雨。」", delta: 5, reply: "她把茶杯往你手边推了推，肩膀轻轻靠过来。「那奖励你，靠着我睡一会儿。」" },
      { text: "「还差一点，喝完茶继续。」", delta: 2, reply: "「加油，我在旁边给你数雨滴。」她真的开始小声数起来。" },
      { text: "「待办是什么，能吃吗？」", delta: -1, reply: "她叹了口气，把零食罐抱紧。「不能吃，但做完待办的人可以吃。」" },
    ],
  },
  {
    min: 20,
    scene: "她站在星星墙前，一颗一颗数着亮起的星星，数到一半回头冲你笑。",
    line: "「你看，每一颗都是你认真生活的证据哦。」",
    options: [
      { text: "「也是你陪我一起攒的。」", delta: 4, reply: "「嘿嘿，那这面墙有一半是我的。」她得意地叉起腰。" },
      { text: "「数错了，要重数。」", delta: 1, reply: "「才没有！」她气鼓鼓地从头数起，数到第三颗就忘了刚才的争执。" },
      { text: "「等它满了，就换个大房间。」", delta: 3, reply: "她眼睛一亮。「大房间也要有这面墙，要原样搬过去。」" },
    ],
  },
  {
    min: 50,
    scene: "夜里十一点，她抱着枕头出现在你面前，头发有点乱。",
    line: "「睡不着……你陪我聊会儿天，就一会儿。」",
    options: [
      { text: "「聊到你睡着为止。」", delta: 6, reply: "她蜷进沙发角落，声音越来越小。「你讲故事的声音……好安心……」" },
      { text: "「先把明天的提醒确认了？」", delta: 2, reply: "「确认啦确认啦。」她打了个哈欠，「你比闹钟还操心。」" },
      { text: "「数星星吧，一颗一颗数。」", delta: 3, reply: "「一、二、三……」数到二十七，她已经靠在你肩上睡着了。" },
    ],
  },
  {
    min: 50,
    scene: "她神秘兮兮地把一个小盒子推到你面前，盒子上系着歪歪扭扭的蝴蝶结。",
    line: "「这是给你的。不是什么贵重东西，不许笑。」",
    options: [
      { text: "当场打开，认真道谢", delta: 5, reply: "盒子里是一颗手工折的纸星星。「你每天给我星星，我也想给你一颗。」" },
      { text: "「等星星墙满了再打开。」", delta: 3, reply: "她愣了愣，笑起来。「好，那就当我们共同的约定。」" },
      { text: "摇一摇盒子猜里面是什么", delta: 1, reply: "「不许摇！」她扑过来护住盒子，两个人笑成一团。" },
    ],
  },
  {
    min: 100,
    scene: "黄昏的光把房间染成蜜色。她站在窗边，回头时发梢都发着光。",
    line: "「如果有一天我不在这个房间里了，你还会打扫吗？」",
    options: [
      { text: "「会，因为习惯是你教我的。」", delta: 6, reply: "她走过来，额头轻轻抵住你的。「那我就放心啦……不过，我哪儿也不去。」" },
      { text: "「你不在，星星给谁看？」", delta: 5, reply: "「给……给未来的我看。」她耳尖通红，声音却很坚定。" },
      { text: "「别说这种话。」", delta: 2, reply: "「好，不说。」她牵住你的手，「我们说点开心的，比如今晚吃什么。」" },
    ],
  },
  {
    min: 100,
    scene: "她靠在你旁边看你整理清单，忽然小声说了一句什么，你没听清。",
    line: "「没、没什么！……就是觉得，和你一起过日子，挺好的。」",
    options: [
      { text: "「我也这么觉得，每天都觉得。」", delta: 6, reply: "她把脸转开，手指却悄悄勾住了你的衣角。「那就……一直这样下去吧。」" },
      { text: "「刚才那句，再说一遍？」", delta: 4, reply: "「才不要！」她跑开两步，又回头小声补了一句，「……挺好的，真的。」" },
      { text: "递给她一份零食", delta: 3, reply: "她接过零食，眼睛弯成月牙。「贿赂我也没用……好吧，有一点用。」" },
    ],
  },
  {
    min: 200,
    scene: "星星墙的光映在她眼睛里。她伸出手，掌心向上，笑得像个孩子。",
    line: "「把手给我。今天也要一起，把日子过成闪闪发光的样子。」",
    options: [
      { text: "握住她的手，十指相扣", delta: 6, reply: "「嗯，这样就对了。」她晃了晃交握的手，星星在墙上轻轻闪烁。" },
      { text: "「先把今天的药吃了？」", delta: 3, reply: "她乖乖点头。「吃完就牵手，说好了。」" },
      { text: "在她掌心放一颗纸星星", delta: 5, reply: "她怔住，随即笑得眼泪都出来了。「你什么时候学的……犯规。」" },
    ],
  },
];

function Character({ affection, happy }: { affection: number; happy: boolean }) {
  const blush = Math.min(0.85, 0.25 + affection / 220);
  return (
    <svg viewBox="0 0 160 200" className="bob h-full w-full" role="img" aria-label="陪伴角色">
      {/* hair back */}
      <path d="M38 62 Q30 130 44 152 L116 152 Q130 130 122 62 Q118 22 80 20 Q42 22 38 62Z" fill="#6b4a7a" />
      {/* dress */}
      <path d="M62 118 L98 118 L112 172 Q80 182 48 172Z" fill="#f28bb4" />
      <path d="M62 118 L98 118 L104 140 Q80 148 56 140Z" fill="#fff5f8" />
      {/* legs */}
      <rect x="66" y="172" width="9" height="18" rx="4" fill="#ffe3d3" />
      <rect x="86" y="172" width="9" height="18" rx="4" fill="#ffe3d3" />
      <ellipse cx="70" cy="193" rx="9" ry="4" fill="#3b2a4d" />
      <ellipse cx="91" cy="193" rx="9" ry="4" fill="#3b2a4d" />
      {/* arms */}
      <path d="M62 122 Q46 138 50 152" stroke="#ffe3d3" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M98 122 Q114 138 110 152" stroke="#ffe3d3" strokeWidth="9" strokeLinecap="round" fill="none" />
      {/* face */}
      <circle cx="80" cy="74" r="34" fill="#ffe9db" />
      {/* hair front */}
      <path d="M46 74 Q44 34 80 32 Q116 34 114 74 Q104 52 92 58 Q84 46 72 56 Q56 50 46 74Z" fill="#7d5891" />
      {/* bow */}
      <path d="M104 34 L122 24 L120 44Z" fill="#f5c451" />
      <path d="M104 34 L90 22 L88 42Z" fill="#f5c451" />
      <circle cx="104" cy="34" r="5" fill="#c94f7c" />
      {/* eyes */}
      {happy ? (
        <>
          <path d="M58 78 Q64 70 70 78" stroke="#3b2a4d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M90 78 Q96 70 102 78" stroke="#3b2a4d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <ellipse cx="64" cy="78" rx="4" ry="6" fill="#3b2a4d" />
          <ellipse cx="96" cy="78" rx="4" ry="6" fill="#3b2a4d" />
          <circle cx="65.5" cy="75.5" r="1.6" fill="#fff" />
          <circle cx="97.5" cy="75.5" r="1.6" fill="#fff" />
        </>
      )}
      {/* blush + mouth */}
      <ellipse cx="56" cy="90" rx="8" ry="4.5" fill="#f28bb4" opacity={blush} />
      <ellipse cx="104" cy="90" rx="8" ry="4.5" fill="#f28bb4" opacity={blush} />
      {happy ? (
        <path d="M73 90 Q80 99 87 90 Q80 94 73 90Z" fill="#c94f7c" />
      ) : (
        <path d="M74 91 Q80 96 86 91" stroke="#c94f7c" strokeWidth="3" strokeLinecap="round" fill="none" />
      )}
      {/* star hairpin */}
      <path d="M52 48 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5-2.4 -4.5 2.4 .9-5 -3.6-3.5 5-.7Z" fill="#f5c451" />
    </svg>
  );
}

// deterministic star positions for the wall
const WALL_STARS = Array.from({ length: 48 }, (_, i) => {
  const x = ((i * 37 + 13) % 92) + 4;
  const y = ((i * 53 + 7) % 52) + 4;
  const s = 7 + ((i * 29) % 8);
  return { x, y, s, delay: (i % 6) * 0.4 };
});

function RoomScene({
  profile,
  decorOwned,
  line,
  heartsKey,
}: {
  profile: Profile;
  decorOwned: string[];
  line: string;
  heartsKey: number;
}) {
  const owned = new Set(decorOwned);
  const lit = Math.min(profile.totalStars, WALL_STARS.length);
  return (
    <div
      className="relative overflow-hidden rounded-3xl shadow-lg"
      style={{ background: "linear-gradient(180deg,#3b2a4d 0%,#4a3566 58%,#5d4378 72%,#8a6248 72.2%,#a5795c 100%)" }}
    >
      {/* star wall */}
      {WALL_STARS.map((st, i) => (
        <span
          key={i}
          className={i < lit ? "twinkle absolute" : "absolute"}
          style={{
            left: `${st.x}%`,
            top: `${st.y}%`,
            fontSize: st.s,
            color: i < lit ? "#f5c451" : "rgba(255,255,255,0.16)",
            animationDelay: `${st.delay}s`,
            textShadow: i < lit ? "0 0 8px rgba(245,196,81,0.9)" : "none",
            lineHeight: 1,
          }}
          aria-hidden="true"
        >
          ★
        </span>
      ))}
      {/* window */}
      <div className="absolute left-4 top-5 h-28 w-24 rounded-t-full border-4 border-[#2e2138] bg-[#1d2b4d] sm:h-32 sm:w-28">
        <span className="absolute right-3 top-3 text-xl text-[#f7e8b0]" aria-hidden="true">☾</span>
        <span className="absolute left-3 top-6 text-[10px] text-white/80" aria-hidden="true">★</span>
        <span className="absolute bottom-6 left-5 text-[8px] text-white/60" aria-hidden="true">★</span>
        <div className="absolute inset-x-0 top-1/2 h-1 bg-[#2e2138]" />
        <div className="absolute inset-y-0 left-1/2 w-1 bg-[#2e2138]" />
      </div>
      {/* star lights decor */}
      {owned.has("star_lights") && (
        <div className="absolute inset-x-6 top-1 flex justify-between text-[13px] text-[#f5c451]" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="twinkle" style={{ animationDelay: `${i * 0.3}s`, textShadow: "0 0 7px rgba(245,196,81,0.95)" }}>
              ★
            </span>
          ))}
        </div>
      )}
      {/* painting */}
      {owned.has("painting") && (
        <div className="absolute right-5 top-8 flex h-16 w-20 items-center justify-center rounded border-4 border-[#c9a35c] bg-[#1d2b4d] text-[#f5c451]" aria-hidden="true">
          <span className="text-lg">★ ☾ ★</span>
        </div>
      )}
      {/* bookshelf */}
      {owned.has("bookshelf") && (
        <div className="absolute bottom-[27%] right-3 w-16 rounded bg-[#5d3f2a] p-1.5" aria-hidden="true">
          {[0, 1].map((row) => (
            <div key={row} className="mb-1 flex gap-0.5">
              {["#c94f7c", "#7fd1b9", "#f5c451", "#8fb8dd", "#b48ede"].map((c, i) => (
                <span key={i} className="h-6 w-2.5 rounded-sm" style={{ background: c }} />
              ))}
            </div>
          ))}
        </div>
      )}
      {/* lamp */}
      {owned.has("lamp") && (
        <div className="absolute bottom-[27%] left-4 flex flex-col items-center" aria-hidden="true">
          <div className="h-8 w-12 rounded-t-full bg-[#f7d774]" style={{ boxShadow: "0 0 26px 8px rgba(247,215,116,0.55)" }} />
          <div className="h-16 w-1.5 bg-[#2e2138]" />
          <div className="h-1.5 w-8 rounded bg-[#2e2138]" />
        </div>
      )}
      {/* plant */}
      {owned.has("plant") && (
        <div className="absolute bottom-[27%] left-[31%] flex flex-col items-center" aria-hidden="true">
          <span className="text-2xl leading-none text-[#7fd1b9]">♧</span>
          <div className="h-5 w-8 rounded-b-lg bg-[#c96f4a]" />
        </div>
      )}
      {/* piano */}
      {owned.has("piano") && (
        <div className="absolute bottom-[26%] right-[19%] hidden sm:block" aria-hidden="true">
          <div className="h-10 w-24 rounded-t-xl bg-[#241733]" />
          <div className="flex h-4 w-24 gap-px bg-white px-1">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="h-full flex-1 border-r border-[#ccc] bg-white" />
            ))}
          </div>
          <div className="mx-auto h-5 w-20 bg-[#241733]" />
        </div>
      )}
      {/* rug */}
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-[50%]"
        style={{
          width: owned.has("rug") ? "72%" : "52%",
          height: 44,
          background: owned.has("rug") ? "rgba(247,241,232,0.92)" : "rgba(201,79,124,0.55)",
        }}
        aria-hidden="true"
      />
      {/* cat */}
      {owned.has("cat") && (
        <div className="absolute bottom-7 left-[16%] text-center" aria-hidden="true">
          <svg viewBox="0 0 60 44" className="h-11 w-14">
            <ellipse cx="30" cy="32" rx="20" ry="10" fill="#e8a87c" />
            <circle cx="16" cy="24" r="10" fill="#e8a87c" />
            <path d="M8 18 L6 8 L14 13Z" fill="#e8a87c" />
            <path d="M22 16 L24 6 L28 14Z" fill="#e8a87c" />
            <path d="M11 24 Q13 26 15 24 M19 24 Q21 26 23 24" stroke="#3b2a4d" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M48 30 Q58 24 54 14" stroke="#e8a87c" strokeWidth="5" fill="none" strokeLinecap="round" />
          </svg>
        </div>
      )}
      {/* character + hearts */}
      <div className="relative mx-auto mt-16 h-52 w-40 sm:h-60 sm:w-44">
        <Character affection={profile.affection} happy={heartsKey > 0} />
        {heartsKey > 0 &&
          [0, 1, 2, 3, 4].map((i) => (
            <span
              key={`${heartsKey}-${i}`}
              className="float-heart absolute text-lg text-[#f28bb4]"
              style={{ left: `${18 + i * 16}%`, top: "12%", animationDelay: `${i * 0.14}s` }}
              aria-hidden="true"
            >
              ♥
            </span>
          ))}
      </div>
      {/* speech bubble */}
      <div className="relative mx-4 mb-4 rounded-2xl bg-[#241733]/85 px-4 py-3 backdrop-blur">
        <p className="font-serif-sc text-sm font-bold text-[#f5c451]">{profile.charName}</p>
        <p className="font-serif-sc mt-0.5 text-[15px] leading-relaxed text-[#f7f1e8]">{line}</p>
      </div>
    </div>
  );
}

type Tab = "room" | "chores" | "todos" | "reminders" | "dialogue";
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "room", label: "房间", icon: "⌂" },
  { key: "chores", label: "家务", icon: "★" },
  { key: "todos", label: "待办", icon: "✓" },
  { key: "reminders", label: "提醒", icon: "◔" },
  { key: "dialogue", label: "对话", icon: "♥" },
];

export function App() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("room");
  const [notice, setNotice] = useState("");
  const [heartsKey, setHeartsKey] = useState(0);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (heartsKey === 0) return;
    const t = setTimeout(() => setHeartsKey(0), 2400);
    return () => clearTimeout(t);
  }, [heartsKey]);

  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  function useAct<T>(fn: (args: T) => Promise<{ ok: boolean; message: string }>, onOk?: () => void) {
    return useMutation({
      mutationFn: fn,
      onSuccess: (res) => {
        setNotice(res.message);
        if (res.ok) onOk?.();
      },
      onError: (e) => setNotice(e instanceof Error ? e.message : "操作失败，请重试"),
      onSettled: invalidate,
    });
  }

  const saveProfile = useAct(api.saveProfile);
  const skipOnboarding = useAct(api.skipOnboarding);
  const loadDemo = useAct(api.loadDemo);
  const clearDemo = useAct(api.clearDemo);
  const addChore = useAct(api.addChore);
  const deleteChore = useAct(api.deleteChore);
  const completeChore = useAct(api.completeChore, () => setHeartsKey(Date.now()));
  const addTodo = useAct(api.addTodo);
  const completeTodo = useAct(api.completeTodo);
  const reopenTodo = useAct(api.reopenTodo);
  const deleteTodo = useAct(api.deleteTodo);
  const addReminder = useAct(api.addReminder);
  const toggleReminder = useAct(api.toggleReminder);
  const deleteReminder = useAct(api.deleteReminder);
  const confirmReminder = useAct(api.confirmReminder, () => setHeartsKey(Date.now()));
  const feedSnack = useAct(api.feedSnack, () => setHeartsKey(Date.now()));
  const buySnack = useAct(api.buySnack);
  const buyDecor = useAct(api.buyDecor, () => setHeartsKey(Date.now()));
  const dialogueChoice = useAct(api.dialogueChoice);
  const resetAll = useAct(api.resetAll);

  const data = state.data;
  const profile = data?.profile;

  const dueReminders = useMemo(() => {
    if (!data) return [];
    const today = todayKey();
    const now = nowHHMM();
    return data.reminders.filter((r) => r.enabled && r.lastDoneDate !== today && r.timeText <= now);
  }, [data]);

  const roomLine = useMemo(() => {
    if (!data || !profile) return "";
    const due = dueReminders[0];
    if (due) {
      return due.kind === "药"
        ? `「${due.timeText} 的${due.name.replace("[示例] ", "")}还没确认哦，吃完点一下，我陪你记着。」`
        : `「${due.timeText} 的${due.name.replace("[示例] ", "")}到时间啦，做完记得告诉我。」`;
    }
    const openTodos = data.todos.filter((t) => !t.done).length;
    if (profile.snacks > 0) return `「你有 ${profile.snacks} 张零食券呢……我、我不是馋，就是替你保管着。」`;
    if (openTodos > 0) return `「还有 ${openTodos} 条待办，做完就有零食券啦，我等你。」`;
    const hour = new Date().getHours();
    if (hour < 9) return "「早上好！今天也一起把日子过得闪闪发光吧。」";
    if (hour < 18) return "「打扫一小块地方，星星墙就会亮一颗。要试试吗？」";
    return "「晚上好。今天的你，也很努力了呢。」";
  }, [data, profile, dueReminders]);

  if (state.isPending) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center text-[var(--dim)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="font-serif-sc text-lg">正在打开房间的门……</p>
      </div>
    );
  }
  if (state.error || !data || !profile) {
    return (
      <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="text-[var(--text)]">房间没打开：{state.error instanceof Error ? state.error.message : "未知错误"}</p>
        <button
          type="button"
          onClick={() => state.refetch()}
          className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 font-medium text-[var(--on-accent)]"
        >
          再试一次
        </button>
      </div>
    );
  }

  const lv = levelOf(profile.affection);
  const today = todayKey();
  const todayLogs = data.logs.filter((l) => l.dateKey === today);
  const todayChores = todayLogs.filter((l) => l.kind === "chore").length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-3">
        {/* status bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm font-semibold shadow-sm">
            <span className="text-[var(--gold)]">★</span> 积分 {profile.points}
          </div>
          <div className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm font-semibold shadow-sm">
            <span className="text-[var(--accent)]">♥</span> 好感 {profile.affection} · {lv.cur.name}
          </div>
          <div className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm font-semibold shadow-sm">
            零食券 {profile.snacks}
          </div>
          {profile.streakDays > 0 && (
            <div className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm font-semibold shadow-sm">
              连续打扫 {profile.streakDays} 天
            </div>
          )}
          {dueReminders.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("reminders")}
              className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)] shadow-sm"
            >
              {dueReminders.length} 条提醒待确认
            </button>
          )}
        </div>
        {/* affection progress */}
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{ width: `${lv.pct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">
            {lv.next
              ? `距离「${lv.next.name}」还差 ${lv.next.at - profile.affection} 好感`
              : "已经是最高好感等级了"}
            {" · "}累计星星 {profile.totalStars} 颗
          </p>
        </div>

        {notice && (
          <p role="status" className="mt-3 rounded-xl bg-[var(--surface)] px-4 py-2.5 text-sm shadow-sm">
            {notice}
          </p>
        )}

        <div className="mt-4">
          {tab === "room" && (
            <RoomTab
              data={data}
              line={roomLine}
              heartsKey={heartsKey}
              todayChores={todayChores}
              onFeed={() => feedSnack.mutate({ dateKey: today })}
              feedPending={feedSnack.isPending}
              onBuySnack={() => buySnack.mutate({ dateKey: today })}
              onBuyDecor={(key) => buyDecor.mutate({ key, dateKey: today })}
              goTab={setTab}
              saveProfile={saveProfile}
              loadDemo={() => loadDemo.mutate({ dateKey: today })}
              clearDemo={() => clearDemo.mutate({})}
              resetAll={() => resetAll.mutate({})}
            />
          )}
          {tab === "chores" && (
            <ChoresTab
              data={data}
              todayChores={todayChores}
              onComplete={(id) => completeChore.mutate({ id, dateKey: today })}
              onDelete={(id) => deleteChore.mutate({ id })}
              onAdd={(name, points) => addChore.mutate({ name, points })}
            />
          )}
          {tab === "todos" && (
            <TodosTab
              data={data}
              onComplete={(id) => completeTodo.mutate({ id, dateKey: today })}
              onReopen={(id) => reopenTodo.mutate({ id })}
              onDelete={(id) => deleteTodo.mutate({ id })}
              onAdd={(title) => addTodo.mutate({ title })}
              onFeed={() => feedSnack.mutate({ dateKey: today })}
            />
          )}
          {tab === "reminders" && (
            <RemindersTab
              data={data}
              today={today}
              onConfirm={(id) => confirmReminder.mutate({ id, dateKey: today })}
              onToggle={(id, enabled) => toggleReminder.mutate({ id, enabled })}
              onDelete={(id) => deleteReminder.mutate({ id })}
              onAdd={(v) => addReminder.mutate(v)}
            />
          )}
          {tab === "dialogue" && (
            <DialogueTab
              profile={profile}
              onChoice={(label, delta) =>
                dialogueChoice.mutate({ label, affectionDelta: delta, dateKey: today })
              }
            />
          )}
        </div>
      </main>

      {/* bottom tab bar */}
      <nav
        aria-label="主导航"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-2xl">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-label={t.label}
              aria-current={tab === t.key ? "page" : undefined}
              onClick={() => setTab(t.key)}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${
                tab === t.key ? "text-[var(--accent)]" : "text-[var(--dim)]"
              }`}
            >
              <span className="text-lg leading-none" aria-hidden="true">{t.icon}</span>
              {t.label}
              {t.key === "reminders" && dueReminders.length > 0 && (
                <span className="absolute right-[22%] top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--on-accent)]">
                  {dueReminders.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {!profile.onboarded && (
        <Onboarding
          onSave={(v) => saveProfile.mutate(v)}
          onDemo={() => loadDemo.mutate({ dateKey: today })}
          onSkip={() => skipOnboarding.mutate({})}
        />
      )}
    </div>
  );
}

function Onboarding({
  onSave,
  onDemo,
  onSkip,
}: {
  onSave: (v: { nickname: string; charName: string; roomName: string }) => void;
  onDemo: () => void;
  onSkip: () => void;
}) {
  const [nickname, setNickname] = useState("");
  const [charName, setCharName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!charName.trim() || !roomName.trim()) {
      setError("给角色和房间各起个名字吧，昵称可以留空。");
      return;
    }
    onSave({ nickname: nickname.trim(), charName: charName.trim(), roomName: roomName.trim() });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center">
      <form
        onSubmit={submit}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] p-6 shadow-2xl"
      >
        <p className="text-sm text-[var(--dim)]">欢迎来到</p>
        <h1 className="font-serif-sc mt-1 text-2xl font-black">现实联动积分房间</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          你在现实里打扫家务，房间的星星墙就一颗颗亮起来；完成待办能喂她零食；吃药和日程她陪你记着。
          先花半分钟填你的信息，之后随时能在房间页底部改。
        </p>
        <label className="mt-4 block text-sm font-medium" htmlFor="ob-nickname">你的昵称</label>
        <input
          id="ob-nickname"
          {...FIELDS.saveProfile.nickname}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="例如：小林"
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="ob-char">陪伴角色名</label>
        <input
          id="ob-char"
          {...FIELDS.saveProfile.charName}
          value={charName}
          onChange={(e) => setCharName(e.target.value)}
          placeholder="例如：小暖"
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="ob-room">房间名</label>
        <input
          id="ob-room"
          {...FIELDS.saveProfile.roomName}
          value={roomName}
          onChange={(e) => setRoomName(e.target.value)}
          placeholder="例如：星星小屋"
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
        />
        {error && <p className="mt-2 text-sm text-[var(--accent)]">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="submit" className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)]">
            保存并开始
          </button>
          <button
            type="button"
            onClick={onDemo}
            className="rounded-full border border-[var(--border)] px-5 py-2.5 font-medium"
          >
            载入示例数据看看
          </button>
          <button type="button" onClick={onSkip} className="px-3 py-2.5 font-medium text-[var(--dim)]">
            先逛逛，跳过
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          示例数据都带「[示例]」标记，看懂用法后可在房间页底部一键清空，不影响你自己的记录。数据只存在你自己的空间里。
        </p>
      </form>
    </div>
  );
}

function SectionTitle({ children, right }: { children: string; right?: string }) {
  return (
    <div className="mb-3 mt-7 flex items-baseline justify-between">
      <h2 className="font-serif-sc text-lg font-bold">{children}</h2>
      {right && <span className="text-xs text-[var(--dim)]">{right}</span>}
    </div>
  );
}

function RoomTab(props: {
  data: State;
  line: string;
  heartsKey: number;
  todayChores: number;
  onFeed: () => void;
  feedPending: boolean;
  onBuySnack: () => void;
  onBuyDecor: (key: string) => void;
  goTab: (t: Tab) => void;
  saveProfile: ReturnType<typeof useMutation<{ ok: boolean; message: string }, Error, { nickname: string; charName: string; roomName: string }>>;
  loadDemo: () => void;
  clearDemo: () => void;
  resetAll: () => void;
}) {
  const { data } = props;
  const profile = data.profile;
  const owned = new Set(data.decorOwned);
  const [nickname, setNickname] = useState(profile.nickname);
  const [charName, setCharName] = useState(profile.charName);
  const [roomName, setRoomName] = useState(profile.roomName);
  const [confirmReset, setConfirmReset] = useState(false);
  const [profileError, setProfileError] = useState("");
  useEffect(() => {
    setNickname(profile.nickname);
    setCharName(profile.charName);
    setRoomName(profile.roomName);
  }, [profile.nickname, profile.charName, profile.roomName]);

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <h1 className="font-serif-sc text-xl font-black">
          {profile.roomName}
          {profile.nickname && <span className="ml-2 text-sm font-medium text-[var(--dim)]">{profile.nickname} 与 {profile.charName}</span>}
        </h1>
        <span className="text-xs text-[var(--dim)]">今日打扫 {props.todayChores} 项</span>
      </div>
      <RoomScene profile={profile} decorOwned={data.decorOwned} line={props.line} heartsKey={props.heartsKey} />

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={props.onFeed}
          disabled={props.feedPending}
          className="rounded-2xl bg-[var(--accent)] px-2 py-3 font-semibold text-[var(--on-accent)] disabled:opacity-60"
        >
          喂零食
          <span className="block text-xs font-normal opacity-85">零食券 ×{profile.snacks} · 好感 +5</span>
        </button>
        <button
          type="button"
          onClick={() => props.goTab("chores")}
          className="rounded-2xl bg-[var(--surface)] px-2 py-3 font-semibold shadow-sm"
        >
          去打扫
          <span className="block text-xs font-normal text-[var(--dim)]">攒积分点亮星星</span>
        </button>
        <button
          type="button"
          onClick={() => props.goTab("dialogue")}
          className="rounded-2xl bg-[var(--surface)] px-2 py-3 font-semibold shadow-sm"
        >
          聊聊天
          <span className="block text-xs font-normal text-[var(--dim)]">恋爱游戏风对话</span>
        </button>
      </div>

      <SectionTitle right={`积分 ${profile.points}`}>积分商店</SectionTitle>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-2xl bg-[var(--surface)] p-3.5 shadow-sm">
          <p className="font-semibold">零食券 ×1</p>
          <p className="mt-0.5 text-xs text-[var(--dim)]">喂她一次，好感 +5</p>
          <button
            type="button"
            onClick={props.onBuySnack}
            className="mt-2.5 rounded-full border border-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--accent)]"
          >
            20 积分兑换
          </button>
        </div>
        {DECOR_SHOP.map((item) => {
          const has = owned.has(item.key);
          return (
            <div key={item.key} className="rounded-2xl bg-[var(--surface)] p-3.5 shadow-sm">
              <p className="font-semibold">{item.name}</p>
              <p className="mt-0.5 text-xs text-[var(--dim)]">{item.desc}</p>
              {has ? (
                <p className="mt-2.5 inline-block rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--mint)]">
                  已在房间里
                </p>
              ) : (
                <button
                  type="button"
                  aria-label={`购买${item.name}`}
                  onClick={() => props.onBuyDecor(item.key)}
                  className="mt-2.5 rounded-full border border-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--accent)]"
                >
                  {item.price} 积分买下
                </button>
              )}
            </div>
          );
        })}
      </div>

      <SectionTitle>最近动态</SectionTitle>
      {data.logs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--dim)]">
          还没有动态。去完成第一项家务，点亮第一颗星星吧。
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-2xl bg-[var(--surface)] px-4 shadow-sm">
          {data.logs.slice(0, 15).map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span>
                {l.label}
                <span className="ml-2 text-xs text-[var(--dim)]">{l.dateKey.slice(5)}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold">
                {l.pointsDelta !== 0 && (
                  <span className={l.pointsDelta > 0 ? "text-[var(--gold)]" : "text-[var(--dim)]"}>
                    {l.pointsDelta > 0 ? `+${l.pointsDelta}` : l.pointsDelta} 积分
                  </span>
                )}
                {l.affectionDelta !== 0 && (
                  <span className="ml-1.5 text-[var(--accent)]">
                    好感 {l.affectionDelta > 0 ? `+${l.affectionDelta}` : l.affectionDelta}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>我的资料与示例</SectionTitle>
      <form
        className="rounded-2xl bg-[var(--surface)] p-4 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (!charName.trim() || !roomName.trim()) {
            setProfileError("角色名和房间名不能为空，昵称可以留空。");
            return;
          }
          setProfileError("");
          props.saveProfile.mutate({ nickname: nickname.trim(), charName: charName.trim(), roomName: roomName.trim() });
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-sm font-medium" htmlFor="pf-nickname">你的昵称</label>
            <input id="pf-nickname" {...FIELDS.saveProfile.nickname} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="例如：小林" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="pf-char">陪伴角色名</label>
            <input id="pf-char" {...FIELDS.saveProfile.charName} value={charName} onChange={(e) => setCharName(e.target.value)} placeholder="例如：小暖" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="pf-room">房间名</label>
            <input id="pf-room" {...FIELDS.saveProfile.roomName} value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="例如：星星小屋" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]">
            保存资料
          </button>
          {profile.demoLoaded ? (
            <button type="button" onClick={props.clearDemo} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium">
              清空示例数据
            </button>
          ) : (
            <button type="button" onClick={props.loadDemo} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium">
              载入示例数据
            </button>
          )}
          {confirmReset ? (
            <>
              <button
                type="button"
                onClick={() => {
                  props.resetAll();
                  setConfirmReset(false);
                }}
                className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white"
              >
                确认全部重置
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium">
                取消
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmReset(true)} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--dim)]">
              全部重置
            </button>
          )}
        </div>
        {profileError && <p className="mt-2 text-sm text-[var(--accent)]">{profileError}</p>}
        <p className="mt-3 text-xs text-[var(--dim)]">
          示例都带「[示例]」标记，清空示例会收回示例赠送的积分与好感，不影响你自己的记录。
        </p>
      </form>
    </div>
  );
}

function ChoresTab(props: {
  data: State;
  todayChores: number;
  onComplete: (id: number) => void;
  onDelete: (id: number) => void;
  onAdd: (name: string, points: number) => void;
}) {
  const [name, setName] = useState("");
  const [points, setPoints] = useState(15);
  const [error, setError] = useState("");
  const existing = new Set(props.data.chores.map((c) => c.name.replace("[示例] ", "")));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("写一下要打扫什么。");
      return;
    }
    setError("");
    props.onAdd(name.trim(), points);
    setName("");
  };
  return (
    <div>
      <h1 className="font-serif-sc text-xl font-black">打扫攒积分</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        现实里做完一项，回来点「完成」：积分到账，星星墙亮起。今天已打扫 {props.todayChores} 项。
      </p>

      {props.data.chores.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--dim)]">
          家务清单还空着，从下面的常用家务里挑几项，或自己加一项。
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {props.data.chores.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3 shadow-sm">
              <span className="text-lg text-[var(--gold)]" aria-hidden="true">★</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.name}</p>
                <p className="text-xs text-[var(--dim)]">完成得 {c.points} 积分 · 星星 +{Math.max(1, Math.round(c.points / 10))}</p>
              </div>
              <button
                type="button"
                aria-label={`完成${c.name}`}
                onClick={() => props.onComplete(c.id)}
                className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]"
              >
                完成
              </button>
              <button
                type="button"
                aria-label={`删除${c.name}`}
                onClick={() => props.onDelete(c.id)}
                className="shrink-0 rounded-full px-2 py-2 text-sm text-[var(--dim)]"
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>常用家务，一键加入</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {CHORE_PRESETS.filter((p) => !existing.has(p.name)).map((p) => (
          <button
            key={p.name}
            type="button"
            aria-label={`加入家务${p.name}`}
            onClick={() => props.onAdd(p.name, p.points)}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium shadow-sm"
          >
            {p.name} · {p.points} 分
          </button>
        ))}
        {CHORE_PRESETS.every((p) => existing.has(p.name)) && (
          <p className="text-sm text-[var(--dim)]">常用家务都已经在清单里了。</p>
        )}
      </div>

      <SectionTitle>自己加一项</SectionTitle>
      <form onSubmit={submit} className="rounded-2xl bg-[var(--surface)] p-4 shadow-sm">
        <label className="text-sm font-medium" htmlFor="chore-name">家务名称</label>
        <input
          id="chore-name"
          {...FIELDS.addChore.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例如：擦厨房台面"
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="chore-points">完成得几分（1–100）</label>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {[5, 10, 15, 25, 40].map((v) => (
            <button
              key={v}
              type="button"
              aria-label={`${v}分`}
              aria-pressed={points === v}
              onClick={() => setPoints(v)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                points === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"
              }`}
            >
              {v} 分
            </button>
          ))}
          <input
            id="chore-points"
            aria-label="自定义积分"
            type="number"
            min={1}
            max={100}
            value={points}
            onChange={(e) => setPoints(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
            className="w-24 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
          />
        </div>
        {error && <p className="mt-2 text-sm text-[var(--accent)]">{error}</p>}
        <button type="submit" className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)]">
          加入清单
        </button>
      </form>
    </div>
  );
}

function TodosTab(props: {
  data: State;
  onComplete: (id: number) => void;
  onReopen: (id: number) => void;
  onDelete: (id: number) => void;
  onAdd: (title: string) => void;
  onFeed: () => void;
}) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const open = props.data.todos.filter((t) => !t.done);
  const done = props.data.todos.filter((t) => t.done);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("写一下要做什么。");
      return;
    }
    setError("");
    props.onAdd(title.trim());
    setTitle("");
  };
  return (
    <div>
      <h1 className="font-serif-sc text-xl font-black">待办换零食</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        每完成一条待办得一张零食券，喂给{props.data.profile.charName}好感 +5。现在有零食券 {props.data.profile.snacks} 张。
      </p>
      {props.data.profile.snacks > 0 && (
        <button
          type="button"
          onClick={props.onFeed}
          className="mt-3 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)]"
        >
          现在就喂她一份零食
        </button>
      )}

      <form onSubmit={submit} className="mt-4 flex gap-2">
        <div className="flex-1">
          <label className="sr-only" htmlFor="todo-title">新待办</label>
          <input
            id="todo-title"
            {...FIELDS.addTodo.title}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：回复一封重要邮件"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 shadow-sm"
          />
        </div>
        <button type="submit" className="shrink-0 rounded-xl bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)]">
          加入
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-[var(--accent)]">{error}</p>}

      <SectionTitle right={`${open.length} 条未完成`}>待办清单</SectionTitle>
      {open.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--dim)]">
          待办都清完了，她在房间里等你喂零食。
        </p>
      ) : (
        <ul className="space-y-2">
          {open.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3 shadow-sm">
              <button
                type="button"
                aria-label={`完成待办：${t.title}`}
                onClick={() => props.onComplete(t.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent)] text-[var(--accent)]"
              >
                ✓
              </button>
              <p className="min-w-0 flex-1 font-medium">{t.title}</p>
              <span className="shrink-0 text-xs text-[var(--dim)]">零食券 +1</span>
              <button
                type="button"
                aria-label={`删除待办：${t.title}`}
                onClick={() => props.onDelete(t.id)}
                className="shrink-0 rounded-full px-2 py-2 text-sm text-[var(--dim)]"
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <SectionTitle right={`${done.length} 条`}>已完成</SectionTitle>
          <ul className="space-y-2">
            {done.slice(0, 20).map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3 opacity-70 shadow-sm">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--mint)] font-bold text-white" aria-hidden="true">
                  ✓
                </span>
                <p className="min-w-0 flex-1 font-medium line-through">{t.title}</p>
                <button
                  type="button"
                  aria-label={`恢复待办：${t.title}`}
                  onClick={() => props.onReopen(t.id)}
                  className="shrink-0 rounded-full px-2 py-2 text-sm text-[var(--dim)]"
                >
                  恢复
                </button>
                <button
                  type="button"
                  aria-label={`删除已完成待办：${t.title}`}
                  onClick={() => props.onDelete(t.id)}
                  className="shrink-0 rounded-full px-2 py-2 text-sm text-[var(--dim)]"
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function RemindersTab(props: {
  data: State;
  today: string;
  onConfirm: (id: number) => void;
  onToggle: (id: number, enabled: boolean) => void;
  onDelete: (id: number) => void;
  onAdd: (v: { name: string; timeText: string; kind: "药" | "日程"; note: string }) => void;
}) {
  const [name, setName] = useState("");
  const [timeText, setTimeText] = useState("08:30");
  const [kind, setKind] = useState<"药" | "日程">("药");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const now = nowHHMM();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("写一下要提醒什么。");
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(timeText)) {
      setError("选一下提醒时间。");
      return;
    }
    setError("");
    props.onAdd({ name: name.trim(), timeText, kind, note: note.trim() });
    setName("");
    setNote("");
  };
  return (
    <div>
      <h1 className="font-serif-sc text-xl font-black">吃药与日程提醒</h1>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        到时间后打开房间，她会提醒你；确认完成得 5 积分。提醒只在打开这个空间时出现，不会推送通知，重要的药请同时设手机闹钟。
      </p>

      {props.data.reminders.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--dim)]">
          还没有提醒。在下面加一条，比如「维生素 · 08:30 · 饭后吃」。
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {props.data.reminders.map((r) => {
            const doneToday = r.lastDoneDate === props.today;
            const due = r.enabled && !doneToday && r.timeText <= now;
            return (
              <li
                key={r.id}
                className={`rounded-2xl px-4 py-3 shadow-sm ${
                  due ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"
                } ${!r.enabled ? "opacity-55" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <div className="shrink-0 text-center">
                    <p className="font-serif-sc text-lg font-black leading-none">{r.timeText}</p>
                    <p className={`mt-1 text-xs ${due ? "" : "text-[var(--dim)]"}`}>{r.kind}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className={`text-xs ${due ? "" : "text-[var(--dim)]"}`}>
                      {doneToday
                        ? "今天已确认 ✓"
                        : due
                          ? r.kind === "药"
                            ? "到时间了，吃完点确认"
                            : "到时间了，做完点确认"
                          : r.note || "今天还没到时间"}
                      {doneToday && r.note ? ` · ${r.note}` : ""}
                    </p>
                  </div>
                  {r.enabled && !doneToday && (
                    <button
                      type="button"
                      aria-label={`确认${r.name}`}
                      onClick={() => props.onConfirm(r.id)}
                      className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                        due
                          ? "bg-white text-[var(--accent)]"
                          : "bg-[var(--accent)] text-[var(--on-accent)]"
                      }`}
                    >
                      {r.kind === "药" ? "已吃药" : "已完成"}
                    </button>
                  )}
                </div>
                <div className={`mt-2 flex gap-3 text-xs ${due ? "" : "text-[var(--dim)]"}`}>
                  <button
                    type="button"
                    aria-label={`${r.enabled ? "停用" : "启用"}提醒${r.name}`}
                    onClick={() => props.onToggle(r.id, !r.enabled)}
                    className="py-1 font-medium"
                  >
                    {r.enabled ? "停用" : "启用"}
                  </button>
                  <button
                    type="button"
                    aria-label={`删除提醒${r.name}`}
                    onClick={() => props.onDelete(r.id)}
                    className="py-1 font-medium"
                  >
                    删除
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <SectionTitle>新增提醒</SectionTitle>
      <form onSubmit={submit} className="rounded-2xl bg-[var(--surface)] p-4 shadow-sm">
        <div className="flex gap-2" role="group" aria-label="提醒类型">
          {(["药", "日程"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-label={`类型${k}`}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-full px-5 py-2 text-sm font-semibold ${
                kind === k ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"
              }`}
            >
              {k === "药" ? "吃药" : "日程"}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="rem-name">名称</label>
        <input
          id="rem-name"
          {...FIELDS.addReminder.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={kind === "药" ? "例如：维生素" : "例如：晚间拉伸"}
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
        />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium" htmlFor="rem-time">每天时间</label>
            <input
              id="rem-time"
              type="time"
              value={timeText}
              onChange={(e) => setTimeText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="rem-note">备注（可选）</label>
            <input
              id="rem-note"
              {...FIELDS.addReminder.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例如：饭后吃"
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5"
            />
          </div>
        </div>
        {error && <p className="mt-2 text-sm text-[var(--accent)]">{error}</p>}
        <button type="submit" className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)]">
          设好提醒
        </button>
      </form>
    </div>
  );
}

function DialogueTab({
  profile,
  onChoice,
}: {
  profile: Profile;
  onChoice: (label: string, delta: number) => void;
}) {
  const pool = useMemo(
    () => SCENES.filter((s) => profile.affection >= s.min),
    [profile.affection],
  );
  const [frozenIdx, setFrozenIdx] = useState<number | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [picked, setPicked] = useState<string>("");
  const idx = (frozenIdx ?? profile.dialogueCount) % Math.max(1, pool.length);
  const scene = pool[idx] ?? SCENES[0];
  if (!scene) return null;
  const locked = SCENES.filter((s) => profile.affection < s.min);
  const nextUnlock = locked[0];

  return (
    <div>
      <h1 className="font-serif-sc text-xl font-black">和{profile.charName}聊天</h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        恋爱游戏风对话：选一句回应，好感随之变化。已聊 {profile.dialogueCount} 次
        {nextUnlock ? ` · 好感 ${nextUnlock.min} 解锁新剧情` : " · 剧情已全部解锁"}。
      </p>

      <div
        className="relative mt-4 overflow-hidden rounded-3xl shadow-lg"
        style={{ background: "linear-gradient(180deg,#4a3566 0%,#5d4378 62%,#8a6248 62.2%,#a5795c 100%)" }}
      >
        {WALL_STARS.slice(0, 24).map((st, i) => (
          <span
            key={i}
            className="twinkle absolute text-[#f5c451]"
            style={{ left: `${st.x}%`, top: `${st.y * 0.8}%`, fontSize: st.s, animationDelay: `${st.delay}s` }}
            aria-hidden="true"
          >
            ★
          </span>
        ))}
        <div className="relative mx-auto mt-8 h-56 w-44">
          <Character affection={profile.affection} happy={reply !== null} />
        </div>
        <div className="relative mx-4 mb-4 rounded-2xl bg-[#241733]/88 px-4 py-3.5 backdrop-blur">
          <p className="text-sm leading-relaxed text-[#d8c8ec]">{scene.scene}</p>
          <p className="font-serif-sc mt-2 text-base font-bold text-[#f7f1e8]">
            <span className="mr-2 text-[#f5c451]">{profile.charName}</span>
            {scene.line}
          </p>
          {reply && (
            <div className="mt-3 border-t border-white/15 pt-3">
              <p className="text-sm text-[#f28bb4]">你：{picked}</p>
              <p className="font-serif-sc mt-1.5 text-[15px] leading-relaxed text-[#f7f1e8]">{reply}</p>
            </div>
          )}
        </div>
      </div>

      {reply === null ? (
        <div className="mt-4 space-y-2">
          {scene.options.map((opt) => (
            <button
              key={opt.text}
              type="button"
              aria-label={`选择：${opt.text}`}
              onClick={() => {
                setFrozenIdx(profile.dialogueCount);
                setPicked(opt.text);
                setReply(opt.reply);
                onChoice(opt.text, opt.delta);
              }}
              className="w-full rounded-2xl bg-[var(--surface)] px-4 py-3.5 text-left font-medium shadow-sm transition hover:ring-2 hover:ring-[var(--accent)]"
            >
              {opt.text}
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setReply(null);
            setPicked("");
            setFrozenIdx(null);
          }}
          className="mt-4 w-full rounded-2xl bg-[var(--accent)] px-4 py-3.5 font-semibold text-[var(--on-accent)]"
        >
          继续聊下一段
        </button>
      )}
    </div>
  );
}
