/** 世界状态的读写辅助：时钟/日历、关系图、情绪、记忆、编年史。所有系统都通过这里改状态。 */
import type { Sim } from "./plugin.ts";
import { seedState } from "./rng.ts";
import type { ChronicleEntry, Id, Memory, RelEdge, SimConfig, WorldState } from "./types.ts";
import type { Registries } from "./plugin.ts";

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function nextId(sim: Sim, prefix: string): string {
  sim.world.seq += 1;
  return `${prefix}${sim.world.seq}`;
}

// ---------------------------------------------------------------- 日历

export interface DayInfo {
  day: number;
  year: number;
  seasonIdx: number;
  season: { id: Id; name: string };
  dayOfSeason: number;
  weekdayIdx: number;
  weekday: string;
}

export function dayInfo(config: SimConfig, day: number): DayInfo {
  const cal = config.calendar;
  const perYear = cal.daysPerSeason * cal.seasons.length;
  const inYear = (day - 1) % perYear;
  const seasonIdx = Math.floor(inYear / cal.daysPerSeason);
  const weekdayIdx = (day - 1) % cal.weekdays.length;
  return {
    day,
    year: Math.floor((day - 1) / perYear) + 1,
    seasonIdx,
    season: cal.seasons[seasonIdx]!,
    dayOfSeason: (inYear % cal.daysPerSeason) + 1,
    weekdayIdx,
    weekday: cal.weekdays[weekdayIdx]!,
  };
}

export const today = (sim: Sim): DayInfo => dayInfo(sim.config, sim.world.clock.day);
export const slotId = (sim: Sim, idx = sim.world.clock.slot): Id => sim.config.calendar.slots[idx]!.id;
export const slotName = (sim: Sim, idx = sim.world.clock.slot): string => sim.config.calendar.slots[idx]!.name;
/** 绝对时段编号，用于冷却与记忆时近性。 */
export const absSlot = (sim: Sim): number => (sim.world.clock.day - 1) * sim.config.calendar.slots.length + sim.world.clock.slot;

// ---------------------------------------------------------------- 名称

export function charName(sim: Sim, id: Id): string {
  return sim.reg.characters.get(id)?.name ?? id;
}

export function locName(sim: Sim, id: Id): string {
  return sim.reg.locations.get(id)?.name ?? id;
}

export function charIds(sim: Sim): Id[] {
  return Object.keys(sim.world.chars);
}

// ---------------------------------------------------------------- 关系图（有向边，维度由配置定义）

export const relKey = (from: Id, to: Id): string => `${from}>${to}`;

export function edge(sim: Sim, from: Id, to: Id): RelEdge {
  const key = relKey(from, to);
  let e = sim.world.rel[key];
  if (!e) {
    const dims: Record<string, number> = {};
    for (const d of sim.config.relationship.dims) dims[d.id] = d.default;
    e = { dims, baseline: { ...dims }, labels: [], today: {} };
    sim.world.rel[key] = e;
  }
  return e;
}

export function relGet(sim: Sim, from: Id, to: Id, dim: Id): number {
  if (from === to) return 0;
  const e = sim.world.rel[relKey(from, to)];
  if (e) return e.dims[dim] ?? 0;
  return sim.config.relationship.dims.find((d) => d.id === dim)?.default ?? 0;
}

function floorFor(sim: Sim, e: RelEdge, dim: Id): number | undefined {
  let floor: number | undefined;
  for (const label of e.labels) {
    const f = sim.config.relationship.floors[label]?.[dim];
    if (f !== undefined) floor = floor === undefined ? f : Math.max(floor, f);
  }
  return floor;
}

/** 加减一条边的某个维度，受每日上限、取值范围和标签下限约束。返回实际变化量。 */
export function relAdd(sim: Sim, from: Id, to: Id, dim: Id, delta: number): number {
  if (from === to || delta === 0) return 0;
  const def = sim.config.relationship.dims.find((d) => d.id === dim);
  if (!def) throw new Error(`未知的关系维度：${dim}`);
  const e = edge(sim, from, to);
  const before = e.dims[dim] ?? def.default;
  // 越接近上下限变化越小，避免长期同住/同处的两人把关系刷满。
  const headroom = delta > 0 ? (def.max - before) / Math.max(1, def.max - def.default) : (before - def.min) / Math.max(1, def.default - def.min);
  const scaled = def.default === (delta > 0 ? def.max : def.min) ? delta : delta * clamp(headroom, 0, 1);
  const used = e.today[dim] ?? 0;
  const room = delta > 0 ? def.dailyCap - used : -def.dailyCap - used;
  const allowed = delta > 0 ? Math.max(0, Math.min(scaled, room)) : Math.min(0, Math.max(scaled, room));
  let after = clamp(before + allowed, def.min, def.max);
  const floor = floorFor(sim, e, dim);
  if (floor !== undefined) after = Math.max(after, Math.min(before, floor));
  e.dims[dim] = after;
  e.today[dim] = used + (after - before);
  return after - before;
}

export function addLabel(sim: Sim, from: Id, to: Id, label: string): void {
  const e = edge(sim, from, to);
  if (!e.labels.includes(label)) e.labels.push(label);
}

/** `from` 知道而 `to` 还不知道、且不是关于他们两人的事实，即可以拿来八卦的素材。 */
export function shareableFacts(sim: Sim, from: Id, to: Id): import("./types.ts").FactDef[] {
  const hearer = sim.world.chars[to];
  if (!hearer) return [];
  return (sim.world.chars[from]?.knows ?? [])
    .map((f) => sim.reg.facts.get(f))
    .filter((f): f is import("./types.ts").FactDef => !!f && !hearer.knows.includes(f.id) && !f.about.includes(to) && !f.about.includes(from));
}

// ---------------------------------------------------------------- 情绪

export function addMood(sim: Sim, who: Id, delta: number): void {
  const c = sim.world.chars[who];
  if (!c) return;
  c.mood = clamp(c.mood + delta, sim.config.mood.min, sim.config.mood.max);
}

// ---------------------------------------------------------------- 记忆

export function addMemory(sim: Sim, who: Id, m: Omit<Memory, "id" | "day" | "slot"> & Partial<Pick<Memory, "day" | "slot">>): Memory | undefined {
  const c = sim.world.chars[who];
  if (!c) return undefined;
  const memory: Memory = { id: nextId(sim, "m"), day: sim.world.clock.day, slot: sim.world.clock.slot, ...m };
  const strategyId = sim.reg.characters.get(who)?.memoryStrategy ?? sim.config.memory.strategy;
  sim.reg.memoryStrategies.require(strategyId).add(sim, who, memory);
  c.importanceSinceReflect += memory.importance;
  sim.bus.emitSync("memory:added", { who, memory });
  return memory;
}

export function recallFor(sim: Sim, who: Id, query: { people?: Id[]; tags?: string[] }, k = sim.config.memory.retrieveK): Memory[] {
  const strategyId = sim.reg.characters.get(who)?.memoryStrategy ?? sim.config.memory.strategy;
  return sim.reg.memoryStrategies.require(strategyId).retrieve(sim, who, query, k);
}

// ---------------------------------------------------------------- 编年史

export function chronicle(sim: Sim, entry: Omit<ChronicleEntry, "day" | "slot"> & Partial<Pick<ChronicleEntry, "day" | "slot">>): void {
  const full: ChronicleEntry = { day: sim.world.clock.day, slot: sim.world.clock.slot, ...entry };
  sim.world.chronicle.push(full);
  sim.bus.emitSync("chronicle:entry", { entry: full });
}

// ---------------------------------------------------------------- 初始世界

export function createWorld(config: SimConfig, reg: Registries, seed: number): WorldState {
  const world: WorldState = {
    version: 2,
    seed,
    rng: seedState(seed),
    clock: { day: 1, slot: 0 },
    chars: {},
    rel: {},
    flags: {},
    arcs: { active: [], done: [], lastStarted: {}, timesUsed: {}, emergentLibrary: [], promotedThisSeason: 0, pairCooldown: {} },
    incidents: [],
    recentActions: {},
    tensionLog: [],
    chronicle: [],
    seq: 0,
  };
  const facts = reg.facts.values();
  for (const def of reg.characters.values()) {
    world.chars[def.id] = {
      id: def.id,
      location: def.home,
      mood: def.mood ?? 50,
      baseMood: def.mood ?? 50,
      traits: { ...def.traits },
      tags: [...def.tags],
      knows: facts.filter((f) => f.knownBy.includes(def.id)).map((f) => f.id),
      memories: [],
      beliefs: [],
      exposure: 0,
      importanceSinceReflect: 0,
      claimedSlot: -1,
    };
  }
  const dimIds = config.relationship.dims.map((d) => d.id);
  const setEdge = (from: Id, to: Id, init: Record<string, unknown>): void => {
    if (!world.chars[from] || !world.chars[to]) return;
    const key = relKey(from, to);
    const dims: Record<string, number> = {};
    for (const d of config.relationship.dims) dims[d.id] = world.rel[key]?.dims[d.id] ?? d.default;
    for (const id of dimIds) if (typeof init[id] === "number") dims[id] = init[id] as number;
    const labels = [...new Set([...(world.rel[key]?.labels ?? []), ...((init.labels as string[] | undefined) ?? [])])];
    const note = (init.note as string | undefined) ?? world.rel[key]?.note;
    world.rel[key] = { dims, baseline: { ...dims }, labels, ...(note !== undefined ? { note } : {}), today: {} };
  };
  for (const def of reg.characters.values()) {
    for (const [to, init] of Object.entries(def.relationships ?? {})) setEdge(def.id, to, init);
  }
  for (const patch of reg.relationships.values()) setEdge(patch.from, patch.to, patch);
  return world;
}
