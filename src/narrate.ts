import {
  ACTOR_NAME,
  ITEM_NAME,
  PERIOD_NAME,
  SCENE_NAME,
  describeScene,
  weekdayOf,
} from "./catalog.ts";
import { STAMINA_CAP } from "./catalog.ts";
import type { ActorId, CommandResult, GoalProgress, LegalAction, PublicStatus, SideState, WorldState } from "./types.ts";
import { getRel, goldOf, itemsOf, qtyOf, staminaOf } from "./util.ts";

export const INTRO = `春 1 年，第一周。你在鹈鹕镇的农场醒来。

镇上的人各有各的日子：皮埃尔守着杂货店，玛妮照看牧场，谢恩会去打工，傍晚常去酒馆。你和他们走同一套规矩——金子、种子、作物，都记在同一本账上，谁也不能凭空变出东西来。

本周目标（周日傍晚前）：
  1. 收获并卖出至少一株作物；
  2. 手里至少有 600 金；
  3. 周五傍晚出现在酒馆。

防风草从播种到成熟要四个整天。周一上午种下，记得每天浇水，周五上午就能收。夜里会自动休息，体力会回满。做完眼前的事，用 wait 让时间走到下个时段。

输入 pelican help 查看命令，pelican actions 查看此刻能做的事。`;

export function goalProgress(state: WorldState): GoalProgress {
  const gold = goldOf(state, "farmer");
  const goldReached = gold >= 600;
  const complete = state.flags.cropSold && goldReached && state.flags.fridaySaloon;
  const mark = (ok: boolean) => (ok ? "✓" : "·");
  const text = [
    `本周目标（周日傍晚前）：`,
    `  ${mark(state.flags.cropSold)} 收获并卖出至少一株作物`,
    `  ${mark(goldReached)} 持有至少 600 金（当前 ${gold}）`,
    `  ${mark(state.flags.fridaySaloon)} 周五傍晚出现在酒馆`,
  ].join("\n");
  return {
    cropSold: state.flags.cropSold,
    goldReached,
    fridaySaloon: state.flags.fridaySaloon,
    gold,
    complete,
    weekEnded: state.weekEnded,
    text,
  };
}

export function publicStatus(state: WorldState, side: SideState): PublicStatus {
  const scene = state.actors.farmer.scene;
  const inventory = itemsOf(state, "farmer")
    .filter((i) => i.type !== "stamina" && i.type !== "gold" && i.type !== "empty_plot" && i.type !== "growing_plot")
    .map((i) => ({ type: i.type, name: ITEM_NAME[i.type], qty: i.qty, id: i.id }));
  const plots = [...itemsOf(state, "farmer", "empty_plot"), ...itemsOf(state, "farmer", "growing_plot")]
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
    .map((p) => {
      if (p.type === "empty_plot") {
        return { id: p.id, label: plotLabel(p.id), status: "空地", tendedToday: false, ready: false };
      }
      const ready = !!p.attrs.ready || state.tick >= (p.attrs.dueTick ?? Infinity);
      const tendedToday = (p.attrs.tendedDays ?? []).includes(state.day);
      const dueDay = Math.floor((p.attrs.dueTick ?? 0) / 4) + 1;
      const status = ready ? "已成熟，可以收获" : `防风草生长中（约第 ${dueDay} 天成熟${tendedToday ? "，今日已浇水" : "，今日尚未浇水"}）`;
      return { id: p.id, label: plotLabel(p.id), status, tendedToday, ready };
    });
  const present = (Object.values(state.actors) as WorldState["actors"][ActorId][])
    .filter((a) => a.scene === scene && a.id !== "farmer")
    .map((a) => ({ id: a.id, name: ACTOR_NAME[a.id] }));

  const relationships = (Object.keys(ACTOR_NAME) as ActorId[])
    .filter((id) => id !== "farmer")
    .map((id) => {
      const score = getRel(side.relationships, id, "farmer");
      const mine = getRel(side.relationships, "farmer", id);
      const shown = Math.max(score, mine);
      return { id, name: ACTOR_NAME[id], score: shown, note: relNote(shown) };
    })
    .filter((r) => r.score >= 20 || r.id === "pierre" || r.id === "marnie")
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  return {
    day: state.day,
    weekday: weekdayOf(state.day),
    period: state.period,
    periodName: PERIOD_NAME[state.period],
    season: "spring",
    year: 1,
    tick: state.tick,
    scene,
    sceneName: SCENE_NAME[scene],
    stamina: { current: staminaOf(state, "farmer"), cap: STAMINA_CAP },
    gold: goldOf(state, "farmer"),
    inventory,
    plots,
    present,
    relationships,
    goal: goalProgress(state),
    weekEnded: state.weekEnded,
  };
}

export function formatStatus(state: WorldState, side: SideState): string {
  const s = publicStatus(state, side);
  const inv =
    s.inventory.length === 0
      ? "  （空）"
      : s.inventory.map((i) => `  ${i.name}${i.qty > 1 ? " x" + i.qty : ""}`).join("\n");
  const plots = s.plots.map((p) => `  ${p.label}：${p.status}`).join("\n");
  const here =
    s.present.length === 0
      ? "只有你自己。"
      : s.present.map((p) => p.name).join("、") + "也在这里。";
  const rel =
    s.relationships.length === 0
      ? ""
      : "关系：\n" + s.relationships.map((r) => `  ${r.name} ${r.score}（${r.note}）`).join("\n") + "\n\n";
  const scene = describeScene(s.scene, s.period);
  const end = s.weekEnded ? "\n\n（春天的第一周已经结束。输入 pelican log 回顾这一周。）" : "";
  return [
    `春 ${s.year} 年 第 ${s.day} 天（${s.weekday}）${s.periodName}  ·  ${s.sceneName}`,
    "",
    scene,
    "",
    `在场：${here}`,
    `体力 ${s.stamina.current}/${s.stamina.cap}    金 ${s.gold}`,
    "",
    "行囊：",
    inv,
    "",
    "田地：",
    plots,
    "",
    rel + s.goal.text + end,
  ].join("\n");
}

export function formatActions(actions: LegalAction[]): string {
  const lines = ["此刻你可以："];
  for (const a of actions) {
    lines.push(`  ${a.id.padEnd(28)} ${a.label}`);
  }
  lines.push("");
  lines.push("用法：pelican do <行动编号> [参数]");
  return lines.join("\n");
}

export function recap(state: WorldState, side: SideState): string {
  const g = goalProgress(state);
  const result = g.complete
    ? "你做到了。第一周的三件事都完成了。"
    : "这一周结束了。有的事还没做成，但账还在，春天还会再来——这一版只开放第一周。";
  const missing: string[] = [];
  if (!g.cropSold) missing.push("还没有卖出作物");
  if (!g.goldReached) missing.push(`金子还差 ${Math.max(0, 600 - g.gold)}`);
  if (!g.fridaySaloon) missing.push("周五傍晚没有出现在酒馆");
  const miss = missing.length ? "未完成：" + missing.join("；") + "。" : "";
  const highlights = side.chronicle
    .filter((c) => c.committed && c.source === "txn")
    .slice(-8)
    .map((c) => "  · " + c.text)
    .join("\n");
  return [
    `—— 春 1 年第一周 · 回顾 ——`,
    result,
    miss,
    "",
    `结算时你持有 ${goldOf(state, "farmer")} 金，体力 ${staminaOf(state, "farmer")}/${STAMINA_CAP}。`,
    `防风草种子还剩 ${qtyOf(state, "farmer", "parsnip_seed")}，库存里的防风草 ${qtyOf(state, "farmer", "parsnip") + qtyOf(state, "farmer", "parsnip_poor")} 株。`,
    highlights ? "本周账上记下的几件事：\n" + highlights : "",
    "",
    g.text,
  ]
    .filter((x) => x !== "")
    .join("\n");
}

export function renderHuman(result: CommandResult, state: WorldState, side: SideState, withStatus: boolean): string {
  const parts: string[] = [];
  if (result.narration) parts.push(result.narration.trim());
  if (withStatus) {
    if (parts.length) parts.push("");
    parts.push(formatStatus(state, side));
  }
  if (result.error && !result.ok) {
    parts.push("");
    parts.push("做不到：" + result.error);
  }
  return parts.join("\n");
}

function plotLabel(id: string): string {
  const m = id.match(/(\d+)/);
  return m ? `${m[1]} 号地` : id;
}

function relNote(score: number): string {
  if (score >= 70) return "亲近";
  if (score >= 40) return "熟络";
  if (score >= 20) return "认识";
  return "还生疏";
}
