import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ACTOR_NAME, tickOf } from "../catalog.ts";
import { initialSide } from "../genesis.ts";
import type { LedgerEvent, Period, SideState, WorldState } from "../types.ts";
import { NPCS } from "../types.ts";
import { nextRng, goldOf, itemsOf } from "../util.ts";
import type {
  Commitment, CommitmentKind, Memory, MemoryEntry, MemoryStore, MindView, NpcId, NpcInner, NpcMind, RelState, Rumor, SocialEvent, SocialState, Traits,
} from "./types.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export interface RelConfigRow {
  from: NpcId; to: NpcId; type: string; background: string; affection: number; trust: number; grievance: number; source: string;
}
export interface PersonaRow {
  name: string; role: string; bio: string; mood: number; stress: number; traits: Traits; goals: string[];
}
export const RELATIONS: RelConfigRow[] = JSON.parse(fs.readFileSync(path.join(HERE, "data", "relationships.json"), "utf8")).relations;
export const PERSONAS: Record<NpcId, PersonaRow> = JSON.parse(fs.readFileSync(path.join(HERE, "data", "personas.json"), "utf8")).npcs;

export const NAME = (id: string): string => (ACTOR_NAME as Record<string, string>)[id] ?? id;
export const clamp = (x: number, lo = 0, hi = 100): number => Math.max(lo, Math.min(hi, x));
export const rk = (a: NpcId, b: NpcId): string => `${a}>${b}`;

/** 一次模拟运行时的上下文 */
export interface Ctx {
  state: WorldState;
  side: SideState;
  social: SocialState;
  ledger: LedgerEvent[];
  mind: NpcMind;
  memory: MemoryStore;
  memQueue: { npc: NpcId; entry: MemoryEntry }[];
  /** 每个 NPC 当天发生的事（给反思用） */
  today: Record<NpcId, string[]>;
  /** 本时段每个 NPC 当前所在场景快照（用于见证） */
  speakBudget: number;
  speakLines: number;
}

export function initSocial(seed: number): SocialState {
  const npcs = {} as Record<NpcId, NpcInner>;
  for (const id of NPCS) {
    const p = PERSONAS[id];
    npcs[id] = {
      mood: p.mood, stress: p.stress, traits: { ...p.traits }, baseTraits: { ...p.traits },
      baseMood: p.mood, baseStress: p.stress, drinkStreak: 0, drankToday: false,
      face: 75, desire: id === "lewis" ? 0.3 : id === "marnie" ? 0.15 : 0,
      selfImage: p.bio, intent: null, cooldowns: {}, shiftsCutUntilDay: 0,
      missedShiftToday: false, workedToday: false, hungoverWorkToday: false, ranchNeglectedToday: false,
    };
  }
  const rel: Record<string, RelState> = {};
  for (const a of NPCS) for (const b of NPCS) {
    if (a === b) continue;
    rel[rk(a, b)] = { trust: 45, grievance: 0, type: "镇上的熟面孔", background: "", baseAffection: 10, baseTrust: 45 };
  }
  for (const r of RELATIONS) {
    rel[rk(r.from, r.to)] = { trust: r.trust, grievance: r.grievance, type: r.type, background: r.background, baseAffection: r.affection, baseTrust: r.trust };
  }
  return {
    version: 1, rng: (seed ^ 0x9e3779b9) >>> 0, idSeq: 0, npcs, rel,
    commitments: [], secrets: [{ id: "sec_lm", topic: "lewis_marnie", about: ["lewis", "marnie"], knowers: [] }],
    rumors: [], invitations: [], memories: [], events: [], observations: [], beliefs: [], sensitive: [],
    lastMeetingScenes: [], sellRefusals: {}, leahPrice: 100,
    intentLog: [],
  };
}

/** 把 JSON 里的基础好感写入 side.relationships（只在模拟模式下用，不碰主存档） */
export function seedAffection(side: SideState): void {
  for (const a of NPCS) for (const b of NPCS) {
    if (a === b) continue;
    const k = `${a}>${b}`;
    side.relationships[k] = 10;
  }
  for (const r of RELATIONS) side.relationships[`${r.from}>${r.to}`] = r.affection;
}

export function roll(c: { social: SocialState }): number {
  const r = nextRng(c.social.rng);
  c.social.rng = r.seed;
  return r.value;
}

export function nid(social: SocialState, prefix: string): string {
  social.idSeq += 1;
  return `${prefix}_${social.idSeq}`;
}

export const aff = (c: Ctx, a: NpcId, b: NpcId): number => c.side.relationships[`${a}>${b}`] ?? 0;
export const trust = (c: Ctx, a: NpcId, b: NpcId): number => c.social.rel[rk(a, b)]?.trust ?? 45;
export const grv = (c: Ctx, a: NpcId, b: NpcId): number => c.social.rel[rk(a, b)]?.grievance ?? 0;
export const inner = (c: Ctx, id: NpcId): NpcInner => c.social.npcs[id];

export function bump(c: Ctx, a: NpcId, b: NpcId, d: { aff?: number; trust?: number; grv?: number }): void {
  const r = c.social.rel[rk(a, b)];
  if (!r) return;
  if (d.aff) c.side.relationships[`${a}>${b}`] = clamp((c.side.relationships[`${a}>${b}`] ?? 0) + d.aff);
  if (d.trust) r.trust = clamp(r.trust + d.trust);
  if (d.grv) r.grievance = clamp(r.grievance + d.grv);
}

export function feel(c: Ctx, id: NpcId, d: { mood?: number; stress?: number }): void {
  const n = inner(c, id);
  if (d.mood) n.mood = clamp(n.mood + d.mood);
  if (d.stress) n.stress = clamp(n.stress + d.stress);
}

export function driftTrait(c: Ctx, id: NpcId, key: keyof Traits, delta: number): void {
  const n = inner(c, id);
  const base = n.baseTraits[key];
  n.traits[key] = clamp(n.traits[key] + delta, Math.max(0, base - 30), Math.min(100, base + 30));
}

export function present(c: Ctx, id: NpcId): NpcId[] {
  const sc = c.state.actors[id].scene;
  return NPCS.filter((o) => o !== id && c.state.actors[o].scene === sc);
}

export function cooling(c: Ctx, id: NpcId, key: string): boolean {
  return (inner(c, id).cooldowns[key] ?? -1) > c.state.tick;
}
export function setCooldown(c: Ctx, id: NpcId, key: string, ticks: number): void {
  inner(c, id).cooldowns[key] = c.state.tick + ticks;
}

/** 近期同类事件的降权：每出现一次 ×0.6，窗口 3 天 */
export function repeatPenalty(c: Ctx, kind: string, actors: NpcId[] = []): number {
  const since = c.state.tick - 12;
  let n = 0;
  for (let i = c.social.events.length - 1; i >= 0; i--) {
    const e = c.social.events[i]!;
    if (e.tick < since) break;
    if (e.kind === kind && (actors.length === 0 || actors.every((a) => e.actors.includes(a)))) n++;
  }
  return Math.pow(0.6, n);
}

export function openCommitment(c: Ctx, kind: CommitmentKind, from?: NpcId, to?: NpcId): Commitment | undefined {
  return c.social.commitments.find((x) => x.status === "open" && x.kind === kind && (!from || x.from === from) && (!to || x.to === to));
}

export function addCommitment(c: Ctx, kind: CommitmentKind, from: NpcId, to: NpcId, dueTick: number, detail: Record<string, string | number>, witnesses: NpcId[]): Commitment {
  const cm: Commitment = { id: nid(c.social, "cm"), kind, from, to, createdTick: c.state.tick, dueTick, status: "open", detail, witnesses };
  c.social.commitments.push(cm);
  return cm;
}

const PERIOD_ZH: Record<Period, string> = { morning: "上午", afternoon: "下午", evening: "傍晚", night: "夜里" };
export const periodZh = (p: Period): string => PERIOD_ZH[p];

/** 记录一条社交大事（进 chronicle、记忆、当天回顾、记忆文档队列） */
export function logEvent(
  c: Ctx,
  kind: string,
  actors: NpcId[],
  text: string,
  extra: { p?: number; roll?: number; outcome?: string; valence?: number; memoryFor?: NpcId[]; weight?: number } = {},
): SocialEvent {
  const ev: SocialEvent = {
    id: nid(c.social, "ev"), day: c.state.day, period: c.state.period, tick: c.state.tick, kind, actors, text,
    ...(extra.p !== undefined ? { p: Math.round(extra.p * 1000) / 1000 } : {}),
    ...(extra.roll !== undefined ? { roll: Math.round(extra.roll * 1000) / 1000 } : {}),
    ...(extra.outcome ? { outcome: extra.outcome } : {}),
  };
  c.social.events.push(ev);
  c.side.chronicle.push({ day: ev.day, period: ev.period, tick: ev.tick, text: `〔${kind}〕${text}`, source: "talk", actor: actors[0], committed: false });
  const who = extra.memoryFor ?? actors;
  const mem: Memory = {
    id: nid(c.social, "mem"), tick: ev.tick, day: ev.day, period: ev.period, participants: [...who], kind, text,
    valence: extra.valence ?? 0, weight: extra.weight ?? 1,
  };
  c.social.memories.push(mem);
  for (const n of who) {
    c.today[n].push(`第${ev.day}天${periodZh(ev.period)}：${text}`);
    c.memQueue.push({ npc: n, entry: { tick: ev.tick, day: ev.day, period: ev.period, kind, text, others: who.filter((x) => x !== n) } });
  }
  return ev;
}

export function sharedMemories(c: Ctx, a: NpcId, b: NpcId, limit = 3): string[] {
  return c.social.memories
    .filter((m) => m.participants.includes(a) && m.participants.includes(b) && m.weight > 0.12)
    .sort((x, y) => y.weight - x.weight || y.tick - x.tick)
    .slice(0, limit)
    .map((m) => `第${m.day}天：${m.text}`);
}

export function buildView(c: Ctx, npc: NpcId, memoryText = ""): MindView {
  const p = PERSONAS[npc];
  const n = inner(c, npc);
  const pres = present(c, npc);
  const holding: Record<string, number> = {};
  for (const it of itemsOf(c.state, npc)) {
    if (it.type === "gold" || it.type === "stamina") continue;
    holding[it.type] = (holding[it.type] ?? 0) + it.qty;
  }
  const myBeliefs = c.social.beliefs.filter((b) => b.npc === npc);
  const myObs = c.social.observations.filter((o) => o.observer === npc).slice(-8);
  const mySensitive = c.social.sensitive.filter((s) => s.owners.includes(npc));
  const relationships = NPCS.filter((o) => o !== npc && (c.social.rel[rk(npc, o)]?.type !== "镇上的熟面孔" || pres.includes(o) || c.social.rel[rk(o, npc)]?.type !== "镇上的熟面孔")).map((o) => {
    const r = c.social.rel[rk(npc, o)]!;
    const mayHaveNoticedMe = mySensitive.some((s) => s.possiblyNoticed.includes(o))
      || c.social.commitments.some((x) => x.status === "open" && x.kind === "keep_secret" && x.from === o && x.to === npc);
    const iSuspectTheyHide = myBeliefs.some((b) => b.kind === "guessed_hidden" && b.about.includes(o) && !b.about.includes(npc));
    return {
      other: o, type: r.type, background: r.background,
      affection: Math.round(aff(c, npc, o)), trust: Math.round(r.trust), grievance: Math.round(r.grievance),
      mayHaveNoticedMe, iSuspectTheyHide,
      sharedMemories: sharedMemories(c, npc, o, 2),
    };
  });
  const rumorsIHeard = c.social.rumors
    .filter((r) => r.holders[npc])
    .map((r) => ({ kind: r.kind, about: r.subject, text: r.text, credibility: Math.round(r.holders[npc]!.cred * 100) / 100, heardFrom: r.holders[npc]!.from }));
  return {
    npc, day: c.state.day, period: c.state.period, scene: c.state.actors[npc].scene,
    facts: {
      gold: goldOf(c.state, npc), holding, present: pres,
      openCommitments: c.social.commitments
        .filter((x) => x.status === "open" && (x.from === npc || x.to === npc))
        .map((x) => ({
          id: x.id, kind: x.kind, from: x.from, to: x.to, dueDay: Math.floor(x.dueTick / 4) + 1,
          detail: x.kind === "keep_secret"
            ? { referred: x.from === npc ? "你答应过不把对方在意、向你提起的那件事说出去" : "你拜托对方别外传一件你不想公开的事" }
            : x.detail,
        })),
      myIntentToday: n.intent?.id ?? null,
    },
    self: { name: p.name, role: p.role, mood: Math.round(n.mood), stress: Math.round(n.stress), traits: { ...n.traits }, selfImage: n.selfImage, goals: p.goals },
    relationships, rumorsIHeard,
    observationsRecent: myObs.map((o) => ({ text: o.text, actors: o.actors, cues: o.cues, scene: o.scene })),
    beliefs: myBeliefs.map((b) => ({ about: b.about, kind: b.kind, text: b.text, confidence: b.confidence, source: b.source })),
    todaysEvents: c.today[npc].slice(-6),
    memoryNote: { text: memoryText, mayBeStale: true },
  };
}

export function newCtx(opts: { seed: number; state: WorldState; mind: NpcMind; memory: MemoryStore; speakBudget?: number }): Ctx {
  const side = initialSide(opts.seed);
  seedAffection(side);
  const today = {} as Record<NpcId, string[]>;
  for (const id of NPCS) today[id] = [];
  return { state: opts.state, side, social: initSocial(opts.seed), ledger: [], mind: opts.mind, memory: opts.memory, memQueue: [], today, speakBudget: opts.speakBudget ?? 40, speakLines: 0 };
}

export { tickOf };
