/** 见证、流言传播与反应。在场者先根据自己的观察形成理解，再决定装作没看见、传出去或开口。
 * 流言有来源、可信度每传一次下降、随天数衰减；只在碰面时传（可隔日、隔场景），不是全局广播。 */
import { goldOf, qtyOf } from "../util.ts";
import { PERSONAS, NAME, aff, bump, clamp, driftTrait, feel, grv, inner, logEvent, nid, openCommitment, present, repeatPenalty, roll, trust, buildView } from "./state.ts";
import type { Ctx } from "./state.ts";
import type { BeliefKind, DecideOption, NpcId, Observation, Rumor, RumorKind } from "./types.ts";
import { resolveDecision } from "./decide.ts";
import {
  SCENE_ZH, beliefText, bystandersAt, cuesFor, emitObservation, judgeWeights, maybeMarkKnower,
  observationsOf, registerSensitive, upsertBelief, type ObservableSpec,
} from "./observe.ts";

export function rumorText(kind: RumorKind, subject: NpcId, others: NpcId[]): string {
  switch (kind) {
    case "shane_broke_promise": return `听说谢恩答应了${NAME(others[0] ?? "marnie")}今晚不喝，结果还是在酒馆买了酒`;
    case "lewis_marnie_meeting": return `有人看见${NAME(subject)}和${NAME(others[0] ?? "marnie")}单独待在一起，样子不太寻常`;
    case "shane_unpaid_tab": return `听说谢恩在格斯那儿赊的账一直没还`;
    case "leah_snubbed": return `听说莉亚请人看展，对方答应了却没去`;
    case "pierre_refused_goods": return `听说皮埃尔拒收了${NAME(others[0] ?? "leah")}的货`;
  }
}

export function rumorTextFromObservation(obs: Observation, claim: BeliefKind, observer: NpcId): string {
  const names = obs.actors.filter((a) => a !== observer).map(NAME).join("和");
  const place = SCENE_ZH[obs.scene] ?? obs.scene;
  const cueBits = obs.cues.filter((x) => x !== "ordinary_together" && x !== "asked_not_to_tell");
  const detail = cueBits.length ? cueBits.map((cu) => ({
    lowered_voices: "压低声音说话", parted_quickly: "很快就分开了", sat_aside: "坐在偏处",
    looked_uneasy: "神色不自在", checked_around: "不时朝四周看", unusual_pair: "平时很少单独凑在一起",
    private_location: "待在不太会碰到外人的地方", public_place_odd: "在公开场合却像在避开别人",
    goods_pushed_back: "货物被推了回来", awkward_pause: "气氛顿了一下", asked_not_to_tell: "", ordinary_together: "",
  }[cu])).filter(Boolean).join("，") : "待在一起";
  if (claim === "guessed_hidden") return `有人猜${names}有不愿公开的往来`;
  return `有人看见${names}在${place}：${detail}`;
}

export function startRumor(c: Ctx, kind: RumorKind, subject: NpcId, others: NpcId[], origin: NpcId, eager: boolean, claim?: BeliefKind): Rumor {
  const r: Rumor = {
    id: nid(c.social, "ru"), kind, subject, others, text: rumorText(kind, subject, others), originTick: c.state.tick,
    strength: 1, eager, holders: { [origin]: { cred: 0.95, from: null, tick: c.state.tick } }, claim,
  };
  c.social.rumors.push(r);
  return r;
}

export function startRumorLogged(c: Ctx, kind: RumorKind, subject: NpcId, others: NpcId[], origin: NpcId, eager: boolean, claim?: BeliefKind): Rumor {
  const r = startRumor(c, kind, subject, others, origin, eager, claim);
  logEvent(c, "rumor_started", [origin, subject], `${NAME(origin)}开始念叨：${r.text}。`, { outcome: kind, valence: -0.2, memoryFor: [origin] });
  return r;
}

/** 通用：对一场可观察事件，给在场旁观者发布观察，再各自判断与反应。 */
export async function noticeEvent(c: Ctx, spec: ObservableSpec): Promise<void> {
  const others = bystandersAt(c, spec.scene, spec.actors);
  registerSensitive(c, spec, others);
  for (const w of others) {
    const conspicuous = cuesFor(c, spec, w).filter((x) => x !== "ordinary_together").length;
    const pn = clamp(0.25 + 0.35 * inner(c, w).traits.sociability / 100 + 0.08 * conspicuous, 0.15, 0.9);
    const r = roll(c);
    if (r >= pn) continue;
    const obs = emitObservation(c, w, spec);
    await judgeThenReact(c, w, obs, spec);
  }
}

async function judgeThenReact(c: Ctx, witness: NpcId, obs: Observation, spec: ObservableSpec): Promise<void> {
  const wmap = judgeWeights(obs.cues);
  const options: DecideOption[] = [
    { id: "ordinary", label: "看起来没什么特别", consequence: "当作平常遇见，不会把这事当成把柄", weight: wmap.ordinary },
    { id: "seems_off", label: "觉得有点不对劲，但说不准是什么", consequence: "你会记下这个疑点，再决定要不要声张或开口", weight: wmap.seems_off },
    { id: "guessed_hidden", label: "猜他们在隐瞒什么不愿公开的往来", consequence: "这是你自己的猜测，不是已经证实的事", weight: wmap.guessed_hidden },
  ];
  const res = await resolveDecision(c, {
    trigger: "witness_judge", npc: witness,
    question: `你刚才看到：${obs.text} 仅根据这些观察，你怎么理解？不要把没看到的事当成事实。`,
    options,
  });
  const kind = (["ordinary", "seems_off", "guessed_hidden"] as BeliefKind[]).includes(res.choice as BeliefKind)
    ? res.choice as BeliefKind : "ordinary";
  const belief = upsertBelief(c, {
    npc: witness, about: [...obs.actors], topic: spec.sourceKind, kind,
    confidence: kind === "ordinary" ? 0.45 : kind === "seems_off" ? 0.55 : 0.7,
    source: "judgment", tick: c.state.tick, text: beliefText(kind, obs.actors, witness), fromObservation: obs.id,
  });
  maybeMarkKnower(c, witness, obs.actors, kind);
  logEvent(c, "witness_judged", [witness, ...obs.actors], `${NAME(witness)}看见了这些：${obs.text}${belief.text}`, {
    outcome: kind, valence: kind === "ordinary" ? 0 : -0.1, memoryFor: [witness],
  });
  if (res.source !== "rule" && res.source !== "fallback") {
    const last = c.social.events[c.social.events.length - 1]!;
    last.outcome = `${last.outcome}|mind:${res.source}`;
  }
  if (kind === "ordinary") return;
  await witnessReact(c, witness, obs, spec, kind);
}

async function witnessReact(c: Ctx, witness: NpcId, obs: Observation, spec: ObservableSpec, kind: BeliefKind): Promise<void> {
  const t = inner(c, witness).traits;
  const subject = obs.actors[0]!;
  const grudge = grv(c, witness, subject) / 40;
  const liking = aff(c, witness, subject) / 80;
  const wspread = clamp(((100 - t.discretion) / 50) * 1.05 + t.sociability / 100 + grudge, 0.08, 4) * repeatPenalty(c, "rumor_started", [witness]);
  const wquiet = clamp(t.discretion / 55 + liking * 0.8, 0.1, 4);
  const wconf = clamp(t.pride / 220 + (spec.sourceKind === "promise_broken" ? 0.5 + (grv(c, witness, subject)) / 60 : 0.15), 0.05, 2);
  const options: DecideOption[] = [
    { id: "keep_quiet", label: "装作没看见", consequence: "你不会把这件事说出去", weight: wquiet },
    { id: "spread", label: "传出去", consequence: "你会按自己的理解跟人说，可信度会逐次下降", weight: wspread },
    { id: "confront", label: "私下找当事人，问起刚才看到的事", consequence: "对方可能拜托你别外传（形成保密承诺），也可能没谈拢而事情传开", weight: wconf },
  ];
  const res = await resolveDecision(c, {
    trigger: "witness_react", npc: witness, options,
    question: `你自己的看法是：${beliefText(kind, obs.actors, witness)} 你打算怎么办？`,
  });
  const choice = options.some((o) => o.id === res.choice) ? res.choice : "keep_quiet";
  const who = [witness, ...obs.actors];
  const rkind: RumorKind = rumorKindFor(spec, obs.actors);
  if (choice === "spread") {
    const ru = startRumor(c, rkind, subject, obs.actors.filter((x) => x !== subject), witness, true, kind);
    ru.text = rumorTextFromObservation(obs, kind, witness);
    breakSecrecyIfPromised(c, witness);
    logEvent(c, "rumor_started", [witness, ...obs.actors], `${NAME(witness)}把看到的事说了出去：${ru.text}。`, { outcome: "spread", valence: -0.3, memoryFor: [witness] });
  } else if (choice === "confront") {
    const target = [...obs.actors].sort((a, b) => inner(c, b).traits.pride - inner(c, a).traits.pride || inner(c, b).face - inner(c, a).face)[0]!;
    const p = clamp(0.5 + 0.2 * (aff(c, witness, target) / 100) + 0.15 * (t.discretion - 50) / 50, 0.2, 0.9);
    const r = roll(c);
    for (const a of obs.actors) feel(c, a, { stress: 4 });
    const matter = c.social.sensitive.find((s) => s.owners.some((o) => obs.actors.includes(o)) && s.topic === spec.sourceKind);
    if (r < p) {
      c.social.commitments.push({
        id: nid(c.social, "cm"), kind: "keep_secret", from: witness, to: target,
        createdTick: c.state.tick, dueTick: 1e9, status: "open",
        detail: matter ? { matterId: matter.id } : {}, witnesses: [],
      });
      logEvent(c, "secret_promised", who, `${NAME(witness)}私下找了${NAME(target)}，问起刚才看到的事。${NAME(target)}拜托对方别外传，${NAME(witness)}答应了。`, {
        p, roll: r, outcome: "promised", valence: 0.1, memoryFor: who,
      });
    } else {
      const ru = startRumor(c, rkind, subject, obs.actors.filter((x) => x !== subject), witness, false, kind);
      ru.text = rumorTextFromObservation(obs, kind, witness);
      logEvent(c, "rumor_started", who, `${NAME(witness)}私下找了${NAME(target)}，问起刚才看到的事，没谈拢，事情还是漏了出去：${ru.text}。`, {
        p, roll: r, outcome: "confront_failed", valence: -0.3, memoryFor: who,
      });
    }
  } else {
    logEvent(c, "secret_witnessed", who, `${NAME(witness)}看见了这些：${obs.text}他装作没留意。`, { outcome: "keep_quiet", valence: 0, memoryFor: [witness] });
  }
  if (res.source !== "rule" && res.source !== "fallback") {
    const last = c.social.events[c.social.events.length - 1]!;
    last.outcome = `${last.outcome}|mind:${res.source}`;
  }
}

function rumorKindFor(spec: ObservableSpec, actors: NpcId[]): RumorKind {
  if (spec.sourceKind === "promise_broken") return "shane_broke_promise";
  if (spec.sourceKind === "sale_refused") return "pierre_refused_goods";
  if (actors.includes("lewis") && actors.includes("marnie")) return "lewis_marnie_meeting";
  return "lewis_marnie_meeting";
}

/** 违约等更直接的目击（看到承诺被打破）仍走反应；私下会面请用 noticeEvent。 */
export async function witnessReaction(c: Ctx, witness: NpcId, topic: "meeting" | "broken_promise", subjects: NpcId[]): Promise<void> {
  if (topic === "meeting") {
    const scene = c.state.actors[witness].scene;
    const spec: ObservableSpec = { actors: subjects, scene, intendedPrivate: true, sourceKind: "private_meeting" };
    const obs = emitObservation(c, witness, spec);
    registerSensitive(c, spec, [witness]);
    await judgeThenReact(c, witness, obs, spec);
    return;
  }
  const t = inner(c, witness).traits;
  const subject: NpcId = "shane";
  const grudge = grv(c, witness, subject) / 40;
  const liking = aff(c, witness, subject) / 80;
  const wspread = clamp(((100 - t.discretion) / 50) * 1.05 + t.sociability / 100 + grudge, 0.08, 4) * repeatPenalty(c, "rumor_started", [witness]);
  const wquiet = clamp(t.discretion / 55 + liking * 0.8, 0.1, 4);
  const wconf = clamp(t.pride / 220 + 0.5 + (grv(c, witness, "shane") + (witness === "gus" ? 10 : 0)) / 60, 0.05, 2);
  const options: DecideOption[] = [
    { id: "keep_quiet", label: "不声张", consequence: "什么都不会传出去", weight: wquiet },
    { id: "spread", label: "传出去", consequence: "流言开始在镇上流传，可信度会逐次下降", weight: wspread },
    { id: "confront", label: `私下找${NAME(subjects[0] ?? "shane")}说他`, consequence: "对方压力增加；你的怨气会稍微出一点", weight: wconf },
  ];
  const res = await resolveDecision(c, {
    trigger: "witness", npc: witness, options,
    question: `你看见谢恩违背了对${NAME(subjects[0] ?? "marnie")}的承诺。你怎么办？`,
  });
  const choice = options.some((o) => o.id === res.choice) ? res.choice : "keep_quiet";
  const who = [witness, ...subjects];
  if (choice === "spread") {
    const ru = startRumor(c, "shane_broke_promise", subject, subjects, witness, true);
    logEvent(c, "rumor_started", [witness, ...subjects], `${NAME(witness)}把看到的事说了出去：${ru.text}。`, { outcome: "spread", valence: -0.3, memoryFor: [witness] });
  } else if (choice === "confront") {
    feel(c, "shane", { stress: 3, mood: -2 });
    bump(c, "shane", witness, { grv: 2 });
    bump(c, witness, "shane", { grv: -3 });
    logEvent(c, "confronted", [witness, "shane"], `${NAME(witness)}当面说了谢恩违约的事。`, { outcome: "confront", valence: -0.2 });
  } else {
    logEvent(c, "secret_witnessed", who, `${NAME(witness)}看在眼里，没有声张。`, { outcome: "keep_quiet", valence: 0, memoryFor: [witness] });
  }
  if (res.source !== "rule") c.social.events[c.social.events.length - 1]!.outcome += `|mind:${res.source}`;
}

function breakSecrecyIfPromised(c: Ctx, teller: NpcId): void {
  const cm = c.social.commitments.find((x) => x.status === "open" && x.kind === "keep_secret" && x.from === teller);
  if (cm) cm.status = "broken";
}

/** 只在碰面的人之间传话（同一时段同场景）。可以隔日、换场景再传。不是全局广播。每对每时段最多传一条。 */
export async function gossipRound(c: Ctx): Promise<void> {
  const scenes = new Set(Object.values(c.state.actors).map((a) => a.scene));
  for (const sc of scenes) {
    const here = (Object.keys(c.state.actors) as (NpcId | "farmer")[]).filter((x): x is NpcId => x !== "farmer" && c.state.actors[x].scene === sc);
    if (here.length < 2) continue;
    for (const a of here) {
      for (const b of here) {
        if (a === b) continue;
        for (const r of c.social.rumors) {
          const h = r.holders[a];
          if (!h || r.holders[b] || r.strength < 0.12 || r.subject === a) continue;
          const held = c.state.tick - h.tick;
          const delayed = held >= 4 ? 1.7 : held >= 1 ? 1.25 : 1;
          const hub = (sc === "square" || sc === "saloon") && held >= 1 ? 1.45 : 1;
          const p = Math.min(0.75, r.strength * (0.18 + 0.5 * (1 - inner(c, a).traits.discretion / 100)) * (0.45 + aff(c, b, a) / 150) * (r.eager && h.from === null ? 1.5 : 1) * (r.subject === b ? 0.5 : 1) * delayed * hub);
          const rr = roll(c);
          if (rr >= p) continue;
          const cred = Math.min(0.95, h.cred * 0.75 * (0.7 + trust(c, b, a) / 333));
          r.holders[b] = { cred, from: a, tick: c.state.tick };
          logEvent(c, "gossip", [a, b], `${NAME(a)}把一件事告诉了${NAME(b)}：${r.text}（可信度 ${cred.toFixed(2)}）。`, { p, roll: rr, outcome: r.kind, valence: -0.1 });
          const claim: BeliefKind = r.claim ?? "seems_off";
          upsertBelief(c, {
            npc: b, about: [r.subject, ...r.others], topic: r.kind, kind: claim,
            confidence: Math.min(0.8, cred), source: "told", tick: c.state.tick,
            text: `听${NAME(a)}说：${r.text}`,
          });
          if (claim === "guessed_hidden" && r.kind === "lewis_marnie_meeting") {
            maybeMarkKnower(c, b, [r.subject, ...r.others], "guessed_hidden");
            breakSecrecyIfPromised(c, a);
          } else if (r.kind === "lewis_marnie_meeting") {
            breakSecrecyIfPromised(c, a);
          }
          await rumorHeard(c, r, b, a, cred);
          break;
        }
      }
    }
  }
}

async function rumorHeard(c: Ctx, r: Rumor, listener: NpcId, teller: NpcId, cred: number): Promise<void> {
  if (listener === r.subject || r.others.includes(listener)) {
    if (r.kind === "lewis_marnie_meeting") {
      feel(c, listener, { stress: 8 * Math.max(0.4, cred), mood: -5 });
      inner(c, "lewis").face = clamp(inner(c, "lewis").face - 12);
      const promised = c.social.commitments.some((x) => x.kind === "keep_secret" && x.from === teller && x.status === "broken");
      bump(c, listener, teller, { grv: promised ? 14 : 6, trust: promised ? -12 : -3 });
      inner(c, "lewis").desire *= 0.5;
      logEvent(c, "rumor_reached_subject", [listener, teller], `${NAME(listener)}听说镇上有人在传和自己有关的事。${promised ? `${NAME(teller)}明明答应过不外传。` : ""}`, { outcome: promised ? "betrayed_secret" : "heard", valence: -0.6 });
    } else if (r.kind === "shane_broke_promise" && listener === "marnie") {
      await betrayedReaction(c, "marnie", teller, cred);
    } else if (r.kind === "shane_unpaid_tab" && listener === "shane") {
      feel(c, "shane", { stress: 4, mood: -4 });
      bump(c, "shane", teller, { grv: 3 });
    } else {
      feel(c, listener, { stress: 4, mood: -3 });
      bump(c, listener, teller, { grv: 2 });
    }
    return;
  }
  if (r.kind === "shane_broke_promise" || r.kind === "shane_unpaid_tab") bump(c, listener, r.subject, { trust: -2 * cred });
  if (r.kind === "pierre_refused_goods") bump(c, listener, r.subject, { trust: -1.5 * cred });
}

/** 被承诺人从流言里得知违约：模型/规则在 confront | forgive | cool_off 里选。 */
export async function betrayedReaction(c: Ctx, promisee: NpcId, teller: NpcId, cred: number): Promise<void> {
  const worry = inner(c, promisee).traits.worry;
  const options: DecideOption[] = [
    { id: "confront", label: "找谢恩当面谈", consequence: "下次碰面时更可能劝他；谢恩压力上升、对你怨气略增", weight: 1 + worry / 50 },
    { id: "forgive", label: "算了，再给一次机会", consequence: "你的怨气下降，操心也少一点", weight: 0.4 + aff(c, promisee, "shane") / 60 },
    { id: "cool_off", label: "冷处理，少给他些方便", consequence: "信任和好感下降；可能减少他的工时", weight: 0.3 + grv(c, promisee, "shane") / 30 },
  ];
  const res = await resolveDecision(c, {
    trigger: "betrayed", npc: promisee, options,
    question: teller === promisee ? "你亲眼看见谢恩答应了今晚不喝却还是喝了。你怎么办？" : `你听${NAME(teller)}说谢恩答应了今晚不喝却还是去喝了（可信度 ${cred.toFixed(2)}）。你怎么办？`,
  });
  const choice = options.some((o) => o.id === res.choice) ? res.choice : "confront";
  const w = Math.max(0.35, cred);
  if (choice === "forgive") {
    bump(c, promisee, "shane", { grv: -6 * w, trust: -2 * w });
    inner(c, promisee).traits.worry = clamp(inner(c, promisee).traits.worry - 2);
    logEvent(c, "betrayed_reaction", [promisee, "shane"], `${NAME(promisee)}听说谢恩违约，叹了口气，决定再给他一次机会。`, { outcome: "forgive", valence: 0.1 });
  } else if (choice === "cool_off") {
    bump(c, promisee, "shane", { grv: 8 * w, trust: -8 * w, aff: -3 * w });
    inner(c, promisee).cooldowns["cool_off"] = c.state.tick + 12;
    logEvent(c, "betrayed_reaction", [promisee, "shane"], `${NAME(promisee)}听说谢恩违约，心里凉了半截，决定先冷一冷。`, { outcome: "cool_off", valence: -0.5 });
  } else {
    bump(c, promisee, "shane", { grv: 5 * w, trust: -5 * w });
    bump(c, "shane", promisee, { grv: 2 * w });
    feel(c, "shane", { stress: 3 });
    inner(c, promisee).cooldowns["confront_ready"] = c.state.tick + 8;
    logEvent(c, "betrayed_reaction", [promisee, "shane"], `${NAME(promisee)}听说谢恩违约，打算见到他当面谈一谈。`, { outcome: "confront", valence: -0.3 });
  }
  driftTrait(c, promisee, "worry", 1);
  const last = c.social.events[c.social.events.length - 1]!;
  if (res.source !== "rule") last.outcome += `|mind:${res.source}`;
  void goldOf; void qtyOf; void PERSONAS; void present; void openCommitment; void buildView; void observationsOf;
}
