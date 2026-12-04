/** 通用观察规则：引擎只发布可观察的事实，不注入「这是秘密约会」这类情节结论。
 * 规则按「是否私下、地点是否公开、这两人平时是否常一起出现、当事人是否在意体面/紧张、旁边有没有人」组合线索。
 * 不针对某一对角色写剧本。 */
import type { SceneId } from "../types.ts";
import { NPCS } from "../types.ts";
import type { Belief, BeliefKind, NpcId, Observation, ObservationCue, SensitiveMatter } from "./types.ts";
import { NAME, inner, logEvent, nid, rk } from "./state.ts";
import type { Ctx } from "./state.ts";

export const SCENE_ZH: Record<string, string> = { farm: "农场", store: "杂货店", ranch: "牧场", saloon: "酒馆", forge: "铁匠铺", square: "广场" };

export const SCENE_PUBLICITY: Record<SceneId, "public" | "semi" | "private"> = {
  square: "public", saloon: "public", store: "semi", farm: "semi", ranch: "private", forge: "private",
};

export type Companionship = "frequent" | "acquaintance" | "unusual";

const FREQUENT_RE = /姑母|侄子|房东|租客|常客|熟客|常去|邻里|买卖|采购|朋友|雇主|同事/;
const UNUSUAL_RE = /不愿公开|私下往来|隐秘/;

/** 只用关系类型/背景字符串判断，不写死角色 id。 */
export function companionship(typeFrom: string, typeTo: string, background = ""): Companionship {
  if (UNUSUAL_RE.test(typeFrom) || UNUSUAL_RE.test(typeTo) || /不想让镇上知道|不愿公开/.test(background)) return "unusual";
  if (FREQUENT_RE.test(typeFrom) || FREQUENT_RE.test(typeTo)) return "frequent";
  return "acquaintance";
}

export function companionshipOf(c: Ctx, a: NpcId, b: NpcId): Companionship {
  const r1 = c.social.rel[rk(a, b)];
  const r2 = c.social.rel[rk(b, a)];
  return companionship(r1?.type ?? "", r2?.type ?? "", `${r1?.background ?? ""} ${r2?.background ?? ""}`);
}

export interface ObservableSpec {
  actors: NpcId[];
  scene: SceneId;
  intendedPrivate: boolean;
  /** 引擎内部分类（private_meeting / sale_refused / tab_refused / secrecy_request / promise_broken），不写进观察措辞里当结论 */
  sourceKind: string;
  asker?: NpcId;
}

/** 当事人有多在意被看见：面子、自尊、想见却想瞒、当天意图是保体面。每人通用字段。 */
export function hideIntensity(c: Ctx, actors: NpcId[]): number {
  if (actors.length === 0) return 0;
  let s = 0;
  for (const a of actors) {
    const n = inner(c, a);
    s += (n.traits.pride / 100) * 0.5;
    s += n.desire * 0.4;
    if (n.intent?.id === "keep_face") s += 0.3;
    if (n.face < 70) s += ((70 - n.face) / 70) * 0.2;
  }
  return Math.max(0, Math.min(1, s / actors.length));
}

const CUE_ZH: Record<ObservationCue, string> = {
  lowered_voices: "压低了声音说话",
  parted_quickly: "没待多久就分开了",
  sat_aside: "坐在比较偏的位子",
  looked_uneasy: "神色有些不自在",
  checked_around: "不时朝四周看一眼",
  unusual_pair: "这两人平时很少这样单独凑在一起",
  private_location: "这地方不太会碰到外人",
  public_place_odd: "在这么公开的地方却像在避开别人",
  goods_pushed_back: "货物被推了回来",
  awkward_pause: "气氛突然顿了一下",
  asked_not_to_tell: "",
  ordinary_together: "两人就像平常碰面一样待了一会儿",
};

export function cuesFor(c: Ctx, spec: ObservableSpec, observer: NpcId): ObservationCue[] {
  if (spec.sourceKind === "secrecy_request") return ["asked_not_to_tell"];
  if (spec.sourceKind === "sale_refused" || spec.sourceKind === "tab_refused") {
    return ["goods_pushed_back", "awkward_pause"];
  }
  const pub = SCENE_PUBLICITY[spec.scene] ?? "semi";
  const pair = spec.actors.length >= 2 ? companionshipOf(c, spec.actors[0]!, spec.actors[1]!) : "acquaintance";
  const hide = hideIntensity(c, spec.actors);
  const cues: ObservationCue[] = [];
  if (!spec.intendedPrivate && pair === "frequent") {
    cues.push("ordinary_together");
    return cues;
  }
  if (pair === "unusual") cues.push("unusual_pair");
  if (pub === "private") cues.push("private_location");
  if (spec.intendedPrivate && pub === "public") {
    cues.push("sat_aside", "lowered_voices");
    if (pair === "unusual") cues.push("public_place_odd");
  }
  if (spec.intendedPrivate && hide >= 0.25) {
    cues.push("looked_uneasy", "checked_around");
    if (pub !== "private" && !cues.includes("parted_quickly")) cues.push("parted_quickly");
  } else if (spec.intendedPrivate && hide >= 0.1) {
    cues.push("looked_uneasy");
  }
  if (cues.length === 0) cues.push("ordinary_together");
  // 部分感知：公开场合里不太爱张望的人，可能听不清压低的声音
  const t = inner(c, observer).traits;
  if (pub === "public" && t.sociability < 30 && cues.includes("lowered_voices") && t.discretion < 80) {
    return cues.filter((x) => x !== "lowered_voices");
  }
  return unique(cues);
}

function unique<T>(xs: T[]): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const x of xs) if (!seen.has(x)) { seen.add(x); out.push(x); }
  return out;
}

export function observationText(_c: Ctx, observer: NpcId, spec: ObservableSpec, cues: ObservationCue[]): string {
  if (cues.includes("asked_not_to_tell")) {
    const asker = NAME(spec.asker ?? spec.actors[0]!);
    return `${asker}过来，拜托你别把刚才看到的事、或对方提到的那件事说出去。`;
  }
  const names = spec.actors.filter((a) => a !== observer).map(NAME).join("和");
  const place = SCENE_ZH[spec.scene] ?? spec.scene;
  const parts = cues.map((cu) => CUE_ZH[cu]).filter(Boolean);
  return `你在${place}看见${names}：${parts.join("，")}。`;
}

export function emitObservation(c: Ctx, observer: NpcId, spec: ObservableSpec, cues?: ObservationCue[]): Observation {
  const cs = cues ?? cuesFor(c, spec, observer);
  const text = observationText(c, observer, spec, cs);
  const obs: Observation = {
    id: nid(c.social, "ob"), tick: c.state.tick, day: c.state.day, period: c.state.period,
    scene: spec.scene, observer, actors: [...spec.actors], cues: cs, text, sourceKind: spec.sourceKind,
  };
  c.social.observations.push(obs);
  logEvent(c, "observation", [observer, ...spec.actors.filter((a) => a !== observer)], text, {
    valence: 0, memoryFor: [observer], outcome: cs.join("+"),
  });
  return obs;
}

export function registerSensitive(c: Ctx, spec: ObservableSpec, possiblyNoticed: NpcId[]): SensitiveMatter {
  const owners = [...spec.actors];
  const noticed = possiblyNoticed.filter((p) => !owners.includes(p));
  const existing = c.social.sensitive.find((s) => s.topic === spec.sourceKind && sameIds(s.owners, owners));
  if (existing) {
    for (const p of noticed) if (!existing.possiblyNoticed.includes(p)) existing.possiblyNoticed.push(p);
    return existing;
  }
  const m: SensitiveMatter = {
    id: nid(c.social, "sen"), owners, topic: spec.sourceKind, about: owners,
    createdTick: c.state.tick, scene: spec.scene, possiblyNoticed: [...noticed],
  };
  c.social.sensitive.push(m);
  return m;
}

function sameIds(a: NpcId[], b: NpcId[]): boolean {
  if (a.length !== b.length) return false;
  const sb = new Set(b);
  return a.every((x) => sb.has(x));
}

export function upsertBelief(c: Ctx, b: Omit<Belief, "id">): Belief {
  const prev = c.social.beliefs.find((x) => x.npc === b.npc && x.topic === b.topic && sameIds(x.about, b.about));
  if (prev) {
    prev.kind = b.kind;
    prev.confidence = b.confidence;
    prev.source = b.source;
    prev.tick = b.tick;
    prev.text = b.text;
    prev.fromObservation = b.fromObservation;
    return prev;
  }
  const full: Belief = { id: nid(c.social, "bl"), ...b };
  c.social.beliefs.push(full);
  return full;
}

export function beliefsOf(c: Ctx, npc: NpcId): Belief[] {
  return c.social.beliefs.filter((b) => b.npc === npc);
}

export function observationsOf(c: Ctx, npc: NpcId): Observation[] {
  return c.social.observations.filter((o) => o.observer === npc);
}

export function judgeWeights(cues: ObservationCue[]): Record<BeliefKind, number> {
  const conspicuous = cues.filter((x) => x !== "ordinary_together").length;
  const asked = cues.includes("asked_not_to_tell") ? 1 : 0;
  const unusual = cues.includes("unusual_pair") && (cues.includes("lowered_voices") || cues.includes("looked_uneasy") || cues.includes("sat_aside")) ? 1 : 0;
  return {
    ordinary: Math.max(0.08, 1.4 - 0.28 * conspicuous - 0.4 * asked),
    seems_off: 0.2 + 0.28 * conspicuous + 0.2 * asked,
    guessed_hidden: 0.03 + 0.1 * conspicuous + 0.28 * asked + 0.22 * unusual,
  };
}

export function beliefText(kind: BeliefKind, actors: NpcId[], observer: NpcId): string {
  const names = actors.filter((a) => a !== observer).map(NAME).join("和");
  if (kind === "ordinary") return `觉得${names}刚才那样，没什么特别。`;
  if (kind === "seems_off") return `觉得${names}刚才有点不对劲，但说不准是什么。`;
  return `心里猜，${names}是在隐瞒什么不愿让人知道的往来。`;
}

/** 在场旁观者（不含当事人）。 */
export function bystandersAt(c: Ctx, scene: SceneId, actors: NpcId[]): NpcId[] {
  return NPCS.filter((x) => !actors.includes(x) && c.state.actors[x].scene === scene);
}

/** 把观察者记入引擎内部对照表（仅当此人自己判断出「有隐瞒」时）。不写进别人的记忆。 */
export function maybeMarkKnower(c: Ctx, npc: NpcId, about: NpcId[], kind: BeliefKind): void {
  if (kind !== "guessed_hidden") return;
  for (const sec of c.social.secrets) {
    if (sec.about.every((a) => about.includes(a)) && !sec.about.includes(npc) && !sec.knowers.includes(npc)) {
      sec.knowers.push(npc);
    }
  }
}
