import type { SimConfig } from "./types.ts";

/** 核心默认配置。内容包的 config.yaml 和命令行参数在此之上深度合并（数组整体替换）。 */
export const DEFAULT_CONFIG: SimConfig = {
  calendar: {
    seasons: [
      { id: "spring", name: "春" },
      { id: "summer", name: "夏" },
      { id: "fall", name: "秋" },
      { id: "winter", name: "冬" },
    ],
    daysPerSeason: 28,
    weekdays: ["周一", "周二", "周三", "周四", "周五", "周六", "周日"],
    slots: [
      { id: "morning", name: "上午" },
      { id: "afternoon", name: "下午" },
      { id: "evening", name: "傍晚" },
      { id: "night", name: "夜里" },
    ],
  },
  relationship: {
    dims: [
      { id: "affinity", name: "好感", min: -100, max: 100, default: 0, decay: 0.02, dailyCap: 12 },
      { id: "trust", name: "信任", min: 0, max: 100, default: 40, decay: 0.02, dailyCap: 10 },
      { id: "tension", name: "紧张", min: 0, max: 100, default: 0, decay: 0.08, dailyCap: 20 },
      { id: "familiarity", name: "熟悉", min: 0, max: 100, default: 10, decay: 0, dailyCap: 6 },
    ],
    floors: {},
  },
  mood: { min: 0, max: 100, decay: 0.25 },
  memory: { strategy: "generative", capacity: 60, retrieveK: 5, reflectThreshold: 30, recencyHalfLifeDays: 5 },
  social: {
    initiativeTrait: "sociability",
    interactionsPerGroup: 2,
    idleWeight: 1.2,
    repeatPenalty: 0.35,
    witnessMemoryImportance: 5,
    incidentMinImportance: 4,
    wanderSlots: ["afternoon"],
  },
  director: {
    maxActiveArcs: 2,
    maxStoryletsPerDay: 1,
    newArcChancePerDay: 0.6,
    beatTimeoutDays: 5,
    weeklyTensionTarget: 14,
    defaultBeatSlots: ["morning", "afternoon", "evening"],
  },
  emergent: { threshold: 1.6, windowDays: 5, maxPerSeason: 3, pairCooldownDays: 14 },
  llm: { providers: ["template"], dailyBudget: 40, timeoutMs: 30_000, maxLinesPerBeat: 4 },
  chronicle: { minImportance: 5 },
  guardrails: [],
  reflection: {
    positive: ["{other}其实是个靠得住的人。", "和{other}待在一起，心里踏实些。"],
    negative: ["{other}最近总让人心里不舒服。", "跟{other}之间好像有道坎。"],
  },
  plugins: {},
};

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends (infer U)[] ? U[] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

export function deepMerge<T>(base: T, ...overrides: unknown[]): T {
  let out: unknown = structuredClone(base);
  for (const o of overrides) out = mergeTwo(out, o);
  return out as T;
}

function mergeTwo(a: unknown, b: unknown): unknown {
  if (b === undefined) return a;
  if (Array.isArray(b) || typeof b !== "object" || b === null) return structuredClone(b);
  if (typeof a !== "object" || a === null || Array.isArray(a)) return structuredClone(b);
  const out: Record<string, unknown> = { ...(a as Record<string, unknown>) };
  for (const [k, v] of Object.entries(b)) out[k] = mergeTwo(out[k], v);
  return out;
}
