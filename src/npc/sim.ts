/** 无玩家的多日 NPC 模拟（不改变现有一周游戏：这里不使用 weekEnded）。
 * mode "legacy" = 只有现有 if-then；mode "social" = 加上关系/承诺/流言等新行为。 */
import { ACTOR_NAME } from "../catalog.ts";
import { advanceTime, newWorld, settleDurations, settleNight } from "../engine.ts";
import { runNpcPolicies } from "../play.ts";
import { NPC_ORDER } from "../policy.ts";
import { NPCS } from "../types.ts";
import type { LedgerEvent, Period, SideState, WorldState } from "../types.ts";
import { assertInvariants, changeQty } from "../ledger.ts";
import type { ActorId, Delta, ItemType } from "../types.ts";
import { deepClone, qtyOf } from "../util.ts";
import { goldOf } from "../util.ts";
import { initialProfile, initialRelationships, InMemoryStore } from "./memory.ts";
import { RuleMind } from "./mind.ts";
import { ledgerRound } from "./policy.ts";
import { dailyIntents, flakeCheck, nightlyEngine, resolutionRound, settleOpenWages, socialRound } from "./social.ts";
import { NAME, RELATIONS, buildView, clamp, feel, bump, grv, inner, logEvent, newCtx, roll, setCooldown, cooling, addCommitment, aff, trust } from "./state.ts";
import type { Ctx } from "./state.ts";
import type { MemoryStore, NpcId, NpcMind, SocialEvent, SocialState } from "./types.ts";

export interface SimOptions {
  seed: number;
  days: number;
  mode: "legacy" | "social";
  mind?: NpcMind;
  memory?: MemoryStore;
  speakBudget?: number;
  onDay?: (day: number, c: Ctx) => void;
}
export interface DaySnap {
  day: number;
  rel: Record<string, [number, number, number]>; // aff,trust,grievance
  npc: Record<string, { mood: number; stress: number; reliability: number; gold: number }>;
}
export interface SimResult {
  mode: "legacy" | "social";
  seed: number;
  days: number;
  state: WorldState;
  side: SideState;
  social?: SocialState;
  ledger: LedgerEvent[];
  snaps: DaySnap[];
  goldConserved: boolean;
  mindStats?: unknown;
  ctx: Ctx;
  txnCounts: Record<string, number>;
}

const PERIODS_RUN: Period[] = ["morning", "afternoon", "evening"];

export async function runSimulation(o: SimOptions): Promise<SimResult> {
  const { state: genesis, event } = newWorld();
  const mind: NpcMind = o.mind ?? new RuleMind();
  const memory = o.memory ?? new InMemoryStore();
  const c = newCtx({ seed: o.seed, state: genesis, mind, memory, speakBudget: o.speakBudget ?? Infinity });
  c.ledger.push(event);
  const social = o.mode === "social";
  if (social) for (const id of NPCS) await memory.init(id, { profile: initialProfile(id), relationships: initialRelationships(id) });
  const snaps: DaySnap[] = [];
  const goldAtStart = Object.values(genesis.items).filter((i) => i.type === "gold").reduce((s, i) => s + i.qty, 0);

  try {
    for (let day = 1; day <= o.days; day++) {
      if (c.state.day !== day || c.state.period !== "morning") throw new Error(`sim out of sync: day ${c.state.day} ${c.state.period}`);
      if (!social && day % 7 === 1) c.side.gusTreatedWeek = false;
      if (social) {
        marnieUpkeep(c);
        await dailyIntents(c);
      }
      for (const p of PERIODS_RUN) {
        if (c.state.period !== p) throw new Error(`sim period mismatch ${c.state.period} != ${p}`);
        if (social) {
          const evStart = c.social.events.length;
          flakeCheck(c);
          await socialRound(c, NPC_ORDER);
          await ledgerRound(c, NPC_ORDER);
          await resolutionRound(c);
          settleOpenWages(c);
          await speakNew(c, evStart);
          await flush(c);
        } else {
          const r = runNpcPolicies(c.state, c.side);
          c.state = r.state;
          c.ledger.push(...r.events);
        }
        await endPeriod(c, social);
      }
      // 此刻是夜里结算后的“夜里→次日早晨”之前：已在 endPeriod 内完成夜间处理
      snaps.push(snapshot(c, day));
      if (social) await reflectAll(c, day);
      o.onDay?.(day, c);
    }
  } finally {
    await mind.close?.();
  }
  assertInvariants(c.state);
  const txn: Record<string, number> = {};
  for (const e of c.ledger) if (e.type === "txn") txn[`${e.actor}:${e.rule}`] = (txn[`${e.actor}:${e.rule}`] ?? 0) + 1;
  return {
    mode: o.mode, seed: o.seed, days: o.days, state: c.state, side: c.side, social: social ? c.social : undefined, ledger: c.ledger, snaps,
    goldConserved: Object.values(c.state.items).filter((i) => i.type === "gold").reduce((s, i) => s + i.qty, 0) === goldAtStart,
    mindStats: mind.stats?.(), ctx: c, txnCounts: txn,
  };
}

async function endPeriod(c: Ctx, social: boolean): Promise<void> {
  const dur = settleDurations(c.state);
  if (dur.event) {
    c.state = dur.state;
    c.ledger.push(dur.event);
    if (dur.narration) c.side.chronicle.push({ day: c.state.day, period: c.state.period, tick: c.state.tick, text: dur.narration, source: "settle", committed: true });
    if (social && dur.narration.includes("工钱没有到手")) wageUnpaid(c);
  }
  const adv = advanceTime(c.state);
  c.state = adv.state;
  c.ledger.push(adv.event);
  if (adv.nightSettle) {
    const night = settleNight(c.state, false); // 不触发 weekEnded：模拟支持连续多周
    c.state = night.state;
    c.ledger.push(night.event);
    if (social) applyRanchNeglect(c, countLaidEggs(night.event, c.state));
    if (c.state.day % 7 === 0) weeklySupply(c);
    if (social) {
      settleOpenWages(c); // 夜里两人都回到牧场，有欠薪且有钱就补发
      nightlyEngine(c);
    }
    const morning = advanceTime(c.state);
    c.state = morning.state;
    c.ledger.push(morning.event);
  }
}

/** 模拟专用：现有一周游戏里 Gus 的初始啤酒会在第 9 天夜里腐败且没有补货机制。
 * 模拟模式每满 7 天夜里“送一次货”（换掉旧的易腐存货，刷新腐败计时；金币不动，守恒不受影响）。legacy 与 social 两种模式都用，保证可比。 */
function weeklySupply(c: Ctx): void {
  const draft = deepClone(c.state);
  const deltas: Delta[] = [];
  const refresh = (owner: ActorId, type: ItemType, qty: number) => {
    const have = qtyOf(draft, owner, type);
    if (have > 0) changeQty(draft, deltas, owner, type, -have);
    changeQty(draft, deltas, owner, type, qty, { createdTick: draft.tick });
  };
  refresh("gus", "beer", 24);
  refresh("gus", "soup", 12);
  refresh("gus", "meal", 8);
  refresh("pierre", "bread", 12);
  changeQty(draft, deltas, "marnie", "hay", 24);
  draft.seq = c.state.seq + 1;
  assertInvariants(draft);
  const ev: LedgerEvent = { type: "settle", seq: draft.seq, kind: "night", deltas, narration: "（模拟专用）每周送货：酒馆、杂货店换上新货，牧场补了干草。" };
  c.state = draft;
  c.ledger.push(ev);
}


function countLaidEggs(event: LedgerEvent, state: WorldState): number {
  if (event.type !== "settle") return 0;
  let n = 0;
  for (const d of event.deltas) {
    if (d.op !== "item_qty") continue;
    const it = state.items[d.itemId];
    if (it?.type === "egg" && it.owner === "marnie" && d.to > d.from) n += d.to - d.from;
  }
  return n;
}

/** 谢恩连续饮酒、宿醉上工或误工时，当天新下的蛋会少一些。不改玛妮金库数字，只改牧场产出。 */
export function applyRanchNeglect(c: Ctx, laid: number): void {
  const s = inner(c, "shane");
  const neglected = s.ranchNeglectedToday || s.missedShiftToday || s.hungoverWorkToday;
  if (!neglected || laid <= 0) return;
  const streak = s.drankToday ? s.drinkStreak + 1 : s.drinkStreak;
  let lose = 0;
  if (s.missedShiftToday) lose += 2;
  else if (s.hungoverWorkToday) lose += 1;
  if (streak >= 4) lose += 1;
  if (streak >= 6) lose += 1;
  lose = Math.min(lose, laid, qtyOf(c.state, "marnie", "egg"));
  if (lose <= 0) return;
  const draft = deepClone(c.state);
  const deltas: Delta[] = [];
  changeQty(draft, deltas, "marnie", "egg", -lose);
  draft.seq = c.state.seq + 1;
  assertInvariants(draft);
  const ev: LedgerEvent = { type: "settle", seq: draft.seq, kind: "night", deltas, narration: `牧场今天照看不周，少产了 ${lose} 枚鸡蛋。` };
  c.state = draft;
  c.ledger.push(ev);
  const why = s.missedShiftToday ? "谢恩没来上工" : s.hungoverWorkToday ? "谢恩带着宿醉上工，做事心不在焉" : "谢恩连着喝酒，牧场少人照料";
  logEvent(c, "ranch_neglected", ["shane", "marnie"], `${why}，少产了 ${lose} 枚鸡蛋。`, { outcome: String(lose), valence: -0.4, memoryFor: ["marnie", "shane"] });
}

export function wageUnpaid(c: Ctx): void {
  if (!c.social.commitments.some((x) => x.kind === "wage_due" && x.status === "open")) {
    addCommitment(c, "wage_due", "marnie", "shane", 1e9, { amount: 80 }, []);
  }
  bump(c, "shane", "marnie", { grv: 8, trust: -6 });
  feel(c, "shane", { stress: 8, mood: -8 });
  feel(c, "marnie", { stress: 6 });
  logEvent(c, "wage_unpaid", ["marnie", "shane"], `牧场金库不够，玛妮没能把这班的工钱发给谢恩。`, { outcome: "unpaid", valence: -0.8 });
}

/** 玛妮的减班：牧场吃紧，或听说谢恩违约后冷处理。 */
function marnieUpkeep(c: Ctx): void {
  const m = inner(c, "marnie");
  const day = c.state.day;
  if (m.shiftsCutUntilDay > 0 && day > m.shiftsCutUntilDay) {
    m.shiftsCutUntilDay = 0;
    logEvent(c, "shifts_resumed", ["marnie", "shane"], `玛妮恢复了谢恩的排班。`, { outcome: "resumed", valence: 0.2 });
    return;
  }
  if (m.shiftsCutUntilDay >= day || cooling(c, "marnie", "cut")) return;
  const streak = inner(c, "shane").drinkStreak;
  const coolOff = (m.cooldowns["cool_off"] ?? 0) > c.state.tick;
  // 不再因为金库「偏紧」就提前减班——那会让工资发不出去的路径永远走不到。
  // 减班只作为对饮酒/违约的反应；金库真不够时由引擎在班次结算时触发 wage_unpaid。
  // 金库已经发不出一班工钱时不再减班，让引擎走 wage_unpaid，而不是靠停工回避。
  if (goldOf(c.state, "marnie") < 80) return;
  const reason = coolOff && roll(c) < 0.7 ? "听说谢恩违约后想冷一冷" : streak >= 3 && roll(c) < Math.min(0.5, m.traits.worry / 200 + (streak - 3) * 0.07) ? "看谢恩连着喝酒不放心" : "";
  if (!reason) return;
  m.shiftsCutUntilDay = day + 1;
  setCooldown(c, "marnie", "cut", 16);
  bump(c, "shane", "marnie", { grv: 3, trust: -2 });
  feel(c, "shane", { stress: 5, mood: -4 });
  logEvent(c, "shifts_cut", ["marnie", "shane"], `玛妮这两天没给谢恩排班（${reason}）。`, { outcome: reason, valence: -0.5 });
}

const SPEAKABLE = new Set(["persuade_accepted", "persuade_refused", "promise_kept", "promise_broken", "sale_refused", "tab_given", "tab_repaid", "treat_given", "secret_meeting", "invite_accepted", "invite_declined", "sell_refused", "apology_accepted", "apology_rejected", "denied_accepted", "denied_rejected", "came_clean", "come_clean_refused", "help_accepted", "help_refused", "covered", "cover_declined", "covered_for", "cover_failed", "distanced", "reconciled", "reconcile_refused"]);
async function speakNew(c: Ctx, from: number): Promise<void> {
  for (let i = from; i < c.social.events.length; i++) {
    const ev = c.social.events[i]!;
    if (!SPEAKABLE.has(ev.kind) || c.speakLines >= c.speakBudget) continue;
    const who = ev.actors[0];
    if (!who) continue;
    const line = await c.mind.speak({ npc: who, view: buildView(c, who), event: { kind: ev.kind, text: ev.text, others: ev.actors.filter((x) => x !== who) }, roll: roll(c) }).catch(() => "");
    if (line) { ev.line = line; c.speakLines++; }
  }
}

async function flush(c: Ctx): Promise<void> {
  const q = c.memQueue.splice(0);
  for (const { npc, entry } of q) await c.memory.append(npc, entry);
}

async function reflectAll(c: Ctx, day: number): Promise<void> {
  const jobs = NPCS.map(async (npc) => {
    const mem = await c.memory.summary(npc).catch(() => "");
    const res = await c.mind.reflect({ npc, day, view: buildView(c, npc, mem), dayEvents: c.today[npc] }).catch(() => ({ notes: "（回顾失败，改日再记）", source: "fallback" as const, selfImage: undefined }));
    return { npc, res };
  });
  const done = await Promise.all(jobs);
  for (const { npc, res } of done) {
    if (res.selfImage) inner(c, npc).selfImage = res.selfImage;
    // 智能体自己写了记忆文档就不再覆盖；规则版由引擎写回
    if (res.source !== "cursor") await c.memory.consolidate(npc, day, res.notes, res.selfImage);
    if (c.memory.syncRelationships) await c.memory.syncRelationships(npc, relationshipTable(c, npc, day));
    c.today[npc] = [];
  }
}

export function relationshipTable(c: Ctx, npc: NpcId, day: number): string {
  const rows = NPCS.filter((o) => o !== npc).map((o) => {
    const r = c.social.rel[`${npc}>${o}`]!;
    if (r.type === "镇上的熟面孔" && r.grievance < 1) return "";
    return `- 第${day}天夜里，我眼中的${NAME(o)}（${r.type}）：好感 ${aff(c, npc, o).toFixed(0)}，信任 ${r.trust.toFixed(0)}，怨气 ${r.grievance.toFixed(0)}`;
  }).filter(Boolean);
  return rows.join("\n");
}

function snapshot(c: Ctx, day: number): DaySnap {
  const rel: DaySnap["rel"] = {};
  for (const r of RELATIONS) {
    const k = `${r.from}>${r.to}`;
    const sr = c.social.rel[k]!;
    rel[k] = [Math.round(c.side.relationships[k] ?? 0), Math.round(sr.trust), Math.round(sr.grievance)];
  }
  const npc: DaySnap["npc"] = {};
  for (const id of NPCS) {
    const n = inner(c, id);
    npc[id] = { mood: Math.round(n.mood), stress: Math.round(n.stress), reliability: Math.round(n.traits.reliability), gold: goldOf(c.state, id) };
  }
  return { day, rel, npc };
}

export type { SocialEvent };
void clamp; void grv; void trust; void ACTOR_NAME;
