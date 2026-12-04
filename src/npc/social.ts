/** NPC 之间的社交行为：每日意图、社交回合（劝说/保密/请汤/赊账/邀请/私下约见）、约会结算、夜间漂移。
 * 所有结果由引擎用种子随机 + 分数掷出，模型只在触发点选“意图/反应”。 */
import { SCENES } from "../types.ts";
import type { SceneId } from "../types.ts";
import { NPCS } from "../types.ts";
import { tickOf, SHOPS } from "../catalog.ts";
import { goldOf, qtyOf } from "../util.ts";
import { execLedger, giftGold, giftItem } from "./ledger-bridge.ts";
import { betrayedReaction, gossipRound, noticeEvent, startRumorLogged, witnessReaction } from "./rumors.ts";
import { resolveBinary, resolveDecision } from "./decide.ts";
import { beliefText, emitObservation, judgeWeights, maybeMarkKnower, observationsOf, registerSensitive, upsertBelief } from "./observe.ts";
import { PERSONAS, NAME, addCommitment, aff, bump, buildView, clamp, cooling, driftTrait, feel, grv, inner, logEvent, nid, openCommitment, present, repeatPenalty, roll, setCooldown, trust, rk } from "./state.ts";
import type { Ctx } from "./state.ts";
import type { BeliefKind, Commitment, DecideOption, InviteActivity, NpcId, SensitiveMatter } from "./types.ts";
import { weightedPick } from "./mind.ts";
import { weightsToProbabilities } from "./sample.ts";
import { extraSocialCandidates, isDistancing } from "./verbs.ts";
import { PERSONAS as _P } from "./state.ts";

const dayOf = (tick: number): number => Math.floor(tick / 4) + 1;
const periodIdx = (tick: number): number => tick % 4;
export const hasIntent = (c: Ctx, npc: NpcId, id: string): boolean => inner(c, npc).intent?.id === id;
const quiet = (c: Ctx, npc: NpcId): number => (hasIntent(c, npc, "keep_to_self") ? 0.5 : hasIntent(c, npc, "seek_company") ? 1.6 : 1);

// ---------------------------------------------------------------------------------------------------------------------

/** 与 dailyIntents 同一套选项和权重，便于探测/测试直接复用。 */
export function dailyIntentOptions(c: Ctx, npc: NpcId): DecideOption[] {
  const n = inner(c, npc);
  const goals = PERSONAS[npc].goals;
  const w: Record<string, number> = {};
  const streak = inner(c, "shane").drinkStreak;
  switch (npc) {
    case "shane": w.dry_out = 0.8 + Math.max(0, aff(c, "shane", "marnie") - 50) / 50 + grv(c, "shane", "gus") / 60; w.drown_sorrows = 0.5 + n.stress / 60 + streak * 0.25; w.avoid_marnie = 0.3 + grv(c, "shane", "marnie") / 25; break;
    case "marnie": w.watch_over_shane = 1 + streak * 0.5 + n.traits.worry / 60; w.meet_lewis = 0.3 + n.desire * 2; w.sell_eggs = qtyOf(c.state, "marnie", "egg") >= 4 ? 1.3 : 0.2; break;
    case "lewis": w.meet_marnie = 0.4 + n.desire * 2.5; w.keep_face = 0.5 + (100 - n.face) / 25; w.patronize_arts = 0.6; break;
    case "gus": w.look_after_shane = 1 + streak * 0.3; w.keep_bar_lively = 1; break;
    case "leah": w.show_her_work = 0.9; w.sell_carvings = qtyOf(c.state, "leah", "wood_carving") > 0 ? 1.4 : 0.3; break;
    case "penny": w.find_students = 0.7 + (goldOf(c.state, "penny") < 50 ? 1 : 0); w.keep_to_self = 1; break;
    case "pierre": w.mind_the_shop = 2; w.court_the_mayor = 0.5; break;
    case "clint": w.come_out_of_the_forge = 0.3 + n.stress / 120; w.stay_in_forge = 2; break;
  }
  return [
    { id: "routine", label: "照常过日子", consequence: "没有特别倾向", weight: 3 },
    { id: "seek_company", label: "今天想多找人说说话", consequence: "更常主动搭话/邀请/溜达", weight: 0.8 + PERSONAS[npc].traits.sociability / 100 },
    { id: "keep_to_self", label: "今天想一个人待着", consequence: "更少社交，也更少溜达", weight: 0.5 + n.stress / 100 },
    ...goals.map((g) => ({ id: g, label: GOAL_LABEL[g] ?? g, consequence: GOAL_EFFECT[g] ?? "", weight: w[g] ?? 0.5 })),
  ];
}

// 每日意图（触发点 1）
export async function dailyIntents(c: Ctx, only?: NpcId[]): Promise<void> {
  const ids = only ?? NPCS;
  // 先清掉昨天的意图，避免 buildView 把「今天的意图」写成昨日选项（例如 keep_to_self 锁死后续决策）。
  for (const npc of ids) inner(c, npc).intent = null;
  const jobs = ids.map(async (npc) => {
    const options = dailyIntentOptions(c, npc);
    const mem = await c.memory.summary(npc).catch(() => "");
    const res = await c.mind.decide({ trigger: "daily_intent", npc, view: buildView(c, npc, mem), options, roll: roll(c), question: "今天你想怎么过？只能从选项里选一个。" });
    return { npc, options, res };
  });
  const results = await Promise.all(jobs);
  for (const { npc, options, res } of results) {
    const ok = options.some((o) => o.id === res.choice);
    inner(c, npc).intent = { day: c.state.day, id: ok ? res.choice : "routine", reason: res.reason };
    if (!ok) inner(c, npc).intent!.reason += `（模型返回的“${res.choice}”不在选项里，回退 routine）`;
    const it = inner(c, npc).intent!;
    const weights = Object.fromEntries(options.map((o) => [o.id, o.weight]));
    c.social.intentLog.push({
      day: c.state.day, npc, id: it.id, reason: it.reason, source: res.source,
      weights, probabilities: res.probabilities ?? weightsToProbabilities(options),
    });
    if (res.source === "cursor") c.today[npc].push(`今天的意图：${it.id}（${res.reason}）`);
  }
}

export const GOAL_LABEL: Record<string, string> = {
  dry_out: "试着少喝/今晚忍一忍", drown_sorrows: "心里堵，想借酒浇愁", avoid_marnie: "躲着玛妮",
  watch_over_shane: "多留意谢恩，必要时劝他", meet_lewis: "想私下见刘易斯", sell_eggs: "把蛋拿去卖点钱",
  meet_marnie: "想私下见玛妮", keep_face: "保住体面，少冒险", patronize_arts: "愿意买点艺术品",
  look_after_shane: "看着谢恩，必要时劝/请他", keep_bar_lively: "把酒馆做热闹",
  show_her_work: "想办法让人看到自己的作品", sell_carvings: "把木雕卖出去",
  find_students: "找人来上课", keep_to_self: "不想张罗", mind_the_shop: "守好店", court_the_mayor: "找机会拉拢镇长",
  come_out_of_the_forge: "难得出去走走", stay_in_forge: "守在铁匠铺",
};
export const GOAL_EFFECT: Record<string, string> = {
  dry_out: "劝说/承诺更容易成功，不太会去赊账", drown_sorrows: "更容易食言、更常开口赊账或求汤", avoid_marnie: "上午不去牧场，容易被玛妮减班",
  watch_over_shane: "更常主动劝谢恩", meet_lewis: "更常发起私下见面", sell_eggs: "更可能带蛋去杂货店",
  meet_marnie: "更常发起私下见面", keep_face: "少冒被人撞见的险，更常请目击者保密", patronize_arts: "更愿意买莉亚的木雕",
  look_after_shane: "更常劝谢恩、愿意请他喝汤", keep_bar_lively: "更常邀人来酒馆，少拒卖",
  show_her_work: "更常邀人看展", sell_carvings: "更常拿木雕去卖", find_students: "更常邀人上课", keep_to_self: "少社交",
  mind_the_shop: "守店", court_the_mayor: "与刘易斯多接触", come_out_of_the_forge: "更常离开铁匠铺", stay_in_forge: "照常守铺",
};

// ---------------------------------------------------------------------------------------------------------------------
// 社交回合
interface Cand { id: string; weight: number; run: () => Promise<void> | void }

export async function socialRound(c: Ctx, order: NpcId[]): Promise<void> {
  for (const npc of order) {
    if (c.state.actors[npc].busy) continue;
    const cands = candidatesFor(c, npc).filter((x) => x.weight > 0.001);
    if (cands.length === 0) continue;
    const none = { id: "none", weight: 1.0, run: () => undefined } as Cand;
    const all = [none, ...cands];
    const pick = weightedPick(all, roll(c));
    await pick.run();
  }
}

export function candidatesFor(c: Ctx, npc: NpcId): Cand[] {
  const out: Cand[] = [];
  const pres = present(c, npc);
  const period = c.state.period;
  const q = quiet(c, npc);
  const n = inner(c, npc);
  const streak = inner(c, "shane").drinkStreak;

  // 劝说 shane（玛妮上午在牧场；格斯傍晚在酒馆）
  if ((npc === "marnie" || npc === "gus") && pres.includes("shane") && !cooling(c, npc, "persuade.shane") && !openCommitment(c, "no_drink", "shane")) {
    if (inner(c, npc).cooldowns["cool_off"] > c.state.tick) { /* 冷处理中不劝 */ }
    else {
      const timeOk = npc === "marnie" ? period === "morning" || period === "afternoon" : period === "evening" || period === "afternoon";
      if (timeOk) {
        const w = (npc === "marnie" ? 0.25 + n.traits.worry / 120 + streak * 0.15 : 0.12 + streak * 0.1 + grv(c, "gus", "shane") / 80) *
          (hasIntent(c, npc, "watch_over_shane") || hasIntent(c, npc, "look_after_shane") ? 2.2 : 1) * (c.social.npcs.marnie.cooldowns["confront_ready"] > c.state.tick && npc === "marnie" ? 3 : 1) * q;
        out.push({ id: "persuade", weight: w * repeatPenalty(c, "persuade_refused", [npc]), run: () => persuade(c, npc) });
      }
    }
  }

  // 请汤（格斯 → 谢恩）
  if (npc === "gus" && pres.includes("shane") && period !== "morning" && !cooling(c, "gus", "treat") && qtyOf(c.state, "gus", "soup") > 0 && goldOf(c.state, "shane") < 80) {
    out.push({ id: "treat", weight: (0.2 + aff(c, "gus", "shane") / 150) * (hasIntent(c, "gus", "look_after_shane") ? 1.5 : 1) * q, run: () => treat(c) });
  }
  // 求汤（谢恩 → 格斯）
  if (npc === "shane" && pres.includes("gus") && period !== "morning" && !cooling(c, "shane", "ask_treat") && goldOf(c.state, "shane") < 40) {
    const cut = c.social.npcs.marnie.shiftsCutUntilDay >= c.state.day;
    out.push({ id: "ask_treat", weight: (0.25 + (cut ? 0.6 : 0)) * (1 - n.traits.pride / 180), run: () => askTreat(c) });
  }
  // 赊账 / 还账（谢恩 ↔ 格斯）
  if (npc === "shane" && pres.includes("gus") && period === "evening") {
    const tab = openCommitment(c, "tab", "shane", "gus");
    if (!tab && !cooling(c, "shane", "ask_tab") && goldOf(c.state, "shane") < 40 && c.state.day >= 2) {
      out.push({ id: "ask_tab", weight: (0.5 + 0.05 * Math.min(streak, 8)) * (hasIntent(c, "shane", "drown_sorrows") ? 2 : hasIntent(c, "shane", "dry_out") ? 0.3 : 1), run: () => askTab(c) });
    }
    if (tab && goldOf(c.state, "shane") >= Number(tab.detail.amount)) {
      const p = clamp(0.25 + 0.65 * n.traits.reliability / 100 + 0.1 * aff(c, "shane", "gus") / 100 - grv(c, "shane", "gus") / 300, 0.1, 0.95);
      out.push({ id: "repay_tab", weight: 3 * p, run: () => repayTab(c, p) });
    }
  }
  // 补发工钱
  if (npc === "marnie" && pres.includes("shane")) {
    const due = openCommitment(c, "wage_due", "marnie", "shane");
    if (due && goldOf(c.state, "marnie") >= Number(due.detail.amount)) out.push({ id: "pay_wage_due", weight: 2.5, run: () => payWageDue(c) });
  }
  // 拜托在场的人别外传：我有一件不想公开的事，且我认为对方可能注意到了（通用，不限定某对角色或某一主题）
  for (const matter of c.social.sensitive.filter((m) => m.owners.includes(npc))) {
    for (const k of matter.possiblyNoticed) {
      if (k === npc || !pres.includes(k)) continue;
      if (c.social.commitments.some((x) => x.kind === "keep_secret" && x.from === k && x.to === npc && x.status === "open")) continue;
      if (cooling(c, npc, `secrecy.${k}`)) continue;
      const w = (0.3 + n.traits.pride / 150) * (hasIntent(c, npc, "keep_face") ? 2 : 1) * (1.5 - n.face / 100);
      out.push({ id: `request_secrecy.${k}`, weight: w, run: () => requestSecrecy(c, npc, k, matter) });
    }
  }
  // 邀请（喝酒邀约可以托人带话，不要求同场景；展览和上课要当面说）
  const inviteTargets = new Set<NpcId>(pres);
  if (npc === "gus" || npc === "lewis" || npc === "shane") for (const o of NPCS) if (o !== npc && inviteActs(npc, o).includes("drink")) inviteTargets.add(o);
  for (const o of inviteTargets) {
    for (const act of inviteActs(npc, o)) {
      if (cooling(c, npc, `invite.${act}.${o}`)) continue;
      if (c.social.invitations.some((v) => v.from === npc && v.to === o && v.status === "accepted")) continue;
      let w = 0.18 * (0.6 + n.traits.sociability / 100) * q * (1 + Math.max(0, aff(c, npc, o) - 20) / 100);
      if (act === "exhibit" && hasIntent(c, npc, "show_her_work")) w *= 2.5;
      if (act === "lesson" && hasIntent(c, npc, "find_students")) w *= 2.5;
      if (act === "drink" && hasIntent(c, npc, "keep_bar_lively")) w *= 2;
      if (act === "lesson" && goldOf(c.state, o) < 50) w *= 0.15; // 对方付不起课酬，不太会开口
      if (act === "lesson" && c.state.period === "evening") continue;
      if (act === "drink" && c.state.period === "morning") w *= 0.5;
      if (act === "drink" && !pres.includes(o)) w *= 0.6;
      if ((act === "exhibit" || act === "lesson") && !pres.includes(o)) continue;
      if (isDistancing(c, npc, o)) continue;
      out.push({ id: `invite.${act}.${o}`, weight: w * repeatPenalty(c, `invite_declined`, [npc, o]) * repeatPenalty(c, "invite_accepted", [npc, o]), run: () => invite(c, npc, o, act) });
    }
  }
  // 私下约见（刘易斯 / 玛妮）。今天选了 keep_to_self 则不把约见列入合法行动；meet_lewis / meet_marnie 仍可加权。
  if (npc === "lewis" || npc === "marnie") {
    const other: NpcId = npc === "lewis" ? "marnie" : "lewis";
    const pending = c.social.invitations.some((v) => v.activity === "meet" && v.status === "accepted" && v.dueTick > c.state.tick);
    if (!pending && !cooling(c, npc, "meet") && !cooling(c, other, "meet") && grv(c, other, npc) < 40 && !hasIntent(c, npc, "keep_to_self") && !isDistancing(c, npc, other)) {
      const face = npc === "lewis" ? 0.4 + 0.6 * (n.face / 100) : 1;
      const w = n.desire * (npc === "lewis" ? 1 : 0.6) * face * (hasIntent(c, npc, "meet_marnie") || hasIntent(c, npc, "meet_lewis") ? 2.5 : hasIntent(c, npc, "keep_face") ? 0.4 : 1) * repeatPenalty(c, "secret_meeting");
      out.push({ id: "propose_meeting", weight: w, run: () => proposeMeeting(c, npc, other) });
    }
  }
  // 通用社交动词（道歉/否认/摊牌/求帮/掩护/疏远/和解）；已有动词不在 extra 里重复。
  out.push(...extraSocialCandidates(c, npc, pres, q));
  return out;
}

function inviteActs(from: NpcId, to: NpcId): InviteActivity[] {
  const a: InviteActivity[] = [];
  if (from === "leah" && to !== "leah") a.push("exhibit");
  if (from === "penny" && to !== "penny") a.push("lesson");
  if ((from === "gus" || from === "shane" || from === "lewis") && to === "clint") a.push("drink");
  if (from === "gus" && (to === "leah" || to === "penny" || to === "pierre")) a.push("drink");
  return a;
}

// --- 劝说 -----------------------------------------------------------------
async function persuade(c: Ctx, p: NpcId): Promise<void> {
  const s = inner(c, "shane");
  setCooldown(c, p, "persuade.shane", 4);
  const prob = clamp(
    0.18 + 0.3 * trust(c, "shane", p) / 100 + 0.25 * aff(c, "shane", p) / 100 - 0.3 * grv(c, "shane", p) / 100 - 0.2 * s.stress / 100 - 0.04 * Math.min(s.drinkStreak, 6) +
      (s.traits.reliability - 50) / 400 + (hasIntent(c, "shane", "dry_out") ? 0.1 : 0) - (hasIntent(c, "shane", "drown_sorrows") ? 0.1 : 0) - (hasIntent(c, "shane", "avoid_marnie") && p === "marnie" ? 0.1 : 0),
    0.03, 0.85);
  const dec = await resolveBinary(c, {
    npc: "shane", trigger: "persuade", pRule: prob,
    question: `${NAME(p)}劝你今晚别去喝。你答应吗？`,
    yes: { id: "accept", label: "答应今晚不喝", consequence: "形成今晚不喝的承诺" },
    no: { id: "refuse", label: "不接这个话", consequence: "对方会不高兴，你压力上升" },
  });
  const r = dec.roll;
  const wit = present(c, "shane").filter((x) => x !== p);
  if (dec.yes) {
    const due = tickOf(c.state.day, "night");
    const informed = p === "marnie" && roll(c) < 0.7 && !wit.includes("gus");
    addCommitment(c, "no_drink", "shane", p, due, { until: "今晚" }, wit.concat(p, informed ? ["gus"] : []));
    bump(c, "shane", p, { trust: 2 });
    feel(c, p, { stress: -3 });
    inner(c, p).traits.worry = clamp(inner(c, p).traits.worry - 3);
    logEvent(c, "persuade_accepted", [p, "shane"], `${NAME(p)}劝谢恩今晚别去喝，谢恩答应了今晚不喝。${informed ? "玛妮顺口托格斯晚上留意。" : ""}`, { p: prob, roll: r, outcome: "promise", valence: 0.3 });
  } else {
    bump(c, "shane", p, { grv: 4 * (0.5 + s.traits.pride / 100) });
    feel(c, "shane", { stress: 4 });
    feel(c, p, { stress: 3 });
    logEvent(c, "persuade_refused", [p, "shane"], `${NAME(p)}劝谢恩少喝点，谢恩没接话。`, { p: prob, roll: r, outcome: "refused", valence: -0.3 });
  }
}

async function treat(c: Ctx): Promise<void> {
  setCooldown(c, "gus", "treat", 12);
  const prob = clamp(aff(c, "gus", "shane") / 100 * 0.8 - grv(c, "gus", "shane") / 100 * 0.7 + 0.1, 0.05, 0.9);
  const dec = await resolveBinary(c, {
    npc: "gus", trigger: "treat", pRule: prob,
    question: "谢恩口袋紧。你要把一碗汤推给他吗？",
    yes: { id: "give", label: "请他喝汤", consequence: "汤会从你这儿转到他手上" },
    no: { id: "skip", label: "先不请", consequence: "什么都不会发生" },
  });
  const r = dec.roll;
  if (dec.yes && execLedger(c, "gus", giftItem("shane", "soup")).ok) {
    bump(c, "shane", "gus", { trust: 2 });
    feel(c, "shane", { mood: 4, stress: -2 });
    logEvent(c, "treat_given", ["gus", "shane"], `格斯看谢恩口袋紧，把一碗汤推给了他。`, { p: prob, roll: r, outcome: "given", valence: 0.4 });
  }
}

async function askTreat(c: Ctx): Promise<void> {
  setCooldown(c, "shane", "ask_treat", 8);
  const pending = !!openCommitment(c, "tab", "shane", "gus");
  const prob = clamp(0.2 + 0.5 * aff(c, "gus", "shane") / 100 - 0.5 * grv(c, "gus", "shane") / 100 - (pending ? 0.3 : 0), 0.03, 0.8);
  const dec = await resolveBinary(c, {
    npc: "gus", trigger: "ask_treat", pRule: prob,
    question: "谢恩没钱，红着脸向你讨一碗汤。你给吗？",
    yes: { id: "give", label: "给一碗汤", consequence: "汤会转到他手上" },
    no: { id: "refuse", label: "不接这个话", consequence: "他会难堪" },
  });
  const r = dec.roll;
  feel(c, "shane", { stress: 1 });
  driftTrait(c, "shane", "pride", -0.4);
  if (qtyOf(c.state, "gus", "soup") > 0 && dec.yes && execLedger(c, "gus", giftItem("shane", "soup")).ok) {
    bump(c, "shane", "gus", { trust: 2, aff: 1 });
    logEvent(c, "ask_treat_given", ["shane", "gus"], `谢恩没钱，红着脸向格斯讨了一碗汤，格斯给了。`, { p: prob, roll: r, outcome: "given", valence: 0.2 });
  } else {
    bump(c, "shane", "gus", { grv: 3 });
    feel(c, "shane", { stress: 4, mood: -4 });
    logEvent(c, "ask_treat_refused", ["shane", "gus"], `谢恩没钱，硬着头皮向格斯讨汤，格斯没接这个话。`, { p: prob, roll: r, outcome: "refused", valence: -0.3 });
  }
}

// --- 赊账：只作为下一天的具体义务，且同时只能有一笔 ---------------------
async function askTab(c: Ctx): Promise<void> {
  setCooldown(c, "shane", "ask_tab", 8);
  const promise = openCommitment(c, "no_drink", "shane");
  const gusKnows = !!promise && promise.witnesses.includes("gus");
  const prob = clamp(0.2 + 0.5 * aff(c, "gus", "shane") / 100 + 0.3 * (trust(c, "gus", "shane") - 40) / 60 - 0.6 * grv(c, "gus", "shane") / 100 - (gusKnows ? 0.4 : 0), 0.03, 0.85);
  const dec = await resolveBinary(c, {
    npc: "gus", trigger: "ask_tab", pRule: prob,
    question: "谢恩身上不够，想先赊一杯。你答应记账吗？",
    yes: { id: "allow", label: "记账，明天傍晚结", consequence: "酒先给他，记下明天到期的账" },
    no: { id: "refuse", label: "不赊", consequence: "他拿不到酒" },
  });
  const r = dec.roll;
  if (dec.yes && qtyOf(c.state, "gus", "beer") > 0 && execLedger(c, "gus", giftItem("shane", "beer"), { applyRel: false }).ok) {
    const price = SHOPS.gus.sellToPlayer.beer ?? 40;
    addCommitment(c, "tab", "shane", "gus", c.state.tick + 4, { amount: price, delayed: 0 }, ["gus"]);
    inner(c, "shane").drankToday = true;
    logEvent(c, "tab_given", ["gus", "shane"], `谢恩身上不够，格斯把酒记在账上，说明天傍晚结。`, { p: prob, roll: r, outcome: "tab", valence: -0.1 });
    if (promise) await breakPromise(c, promise);
  } else {
    bump(c, "shane", "gus", { grv: 2 });
    feel(c, "shane", { stress: 3, mood: -3 });
    logEvent(c, "tab_refused", ["shane", "gus"], `谢恩想先赊一杯，格斯没答应。`, { p: prob, roll: r, outcome: "refused", valence: -0.2 });
  }
}

async function repayTab(c: Ctx, p: number): Promise<void> {
  const tab = openCommitment(c, "tab", "shane", "gus");
  if (!tab) return;
  const dec = await resolveBinary(c, {
    npc: "shane", trigger: "repay_tab", pRule: p,
    question: "你身上够还格斯那笔赊账。这回要还上吗？",
    yes: { id: "repay", label: "把钱还上", consequence: "账清了，信任回升" },
    no: { id: "delay", label: "先不还", consequence: "账还挂着" },
  });
  const r = dec.roll;
  if (dec.yes && execLedger(c, "shane", giftGold("gus", Number(tab.detail.amount)), { applyRel: false }).ok) {
    tab.status = "paid";
    bump(c, "gus", "shane", { trust: 3, grv: -4 });
    driftTrait(c, "shane", "reliability", 0.8);
    logEvent(c, "tab_repaid", ["shane", "gus"], `谢恩把昨天的酒钱还给了格斯。`, { p, roll: r, outcome: "paid", valence: 0.3 });
  }
}

export function payWageDue(c: Ctx): void {
  const due = openCommitment(c, "wage_due", "marnie", "shane");
  if (!due) return;
  if (execLedger(c, "marnie", giftGold("shane", Number(due.detail.amount)), { applyRel: false }).ok) {
    due.status = "paid";
    bump(c, "shane", "marnie", { trust: 3, grv: -3 });
    logEvent(c, "wage_paid_late", ["marnie", "shane"], `玛妮把拖欠的工钱补给了谢恩。`, { outcome: "paid", valence: 0.2 });
  }
}

/** 两人同场且玛妮有钱时立刻补发（含夜里一起回到牧场），避免「卖了蛋却要等到下一时段社交轮」而错过。 */
export function settleOpenWages(c: Ctx): void {
  const due = openCommitment(c, "wage_due", "marnie", "shane");
  if (!due) return;
  if (goldOf(c.state, "marnie") < Number(due.detail.amount)) return;
  if (c.state.actors.marnie.scene !== c.state.actors.shane.scene) return;
  payWageDue(c);
}

/** 违约：被承诺人在场则直接知道；知情的目击者按反应规则处理；其余人只是看见谢恩在喝酒，不知道有承诺。 */
export async function breakPromise(c: Ctx, cm: Commitment): Promise<void> {
  cm.detail.decided = "broken";
  cm.status = "broken";
  driftTrait(c, "shane", "reliability", -1.5);
  feel(c, "shane", { stress: 3 });
  const here = present(c, "shane");
  const promisee = cm.to;
  logEvent(c, "promise_broken", ["shane", promisee, ...here.filter((x) => cm.witnesses.includes(x) && x !== promisee)], `谢恩答应过${NAME(promisee)}今晚不喝，还是喝了。`, { outcome: "broken", valence: -0.6, memoryFor: ["shane"] });
  if (here.includes(promisee)) {
    bump(c, promisee, "shane", { grv: 8, trust: -8 });
    await betrayedReaction(c, promisee, promisee, 1);
  }
  const knowers = here.filter((x) => x !== promisee && cm.witnesses.includes(x));
  for (const w of knowers) {
    if (roll(c) < (w === "gus" ? 1 : 0.7)) {
      bump(c, w, "shane", { trust: -5, grv: 4 });
      await witnessReaction(c, w, "broken_promise", [promisee]);
    }
  }
}

// --- 保密请求（通用）：只把「对方来拜托你别把刚才看到/提到的事说出去」写入对方记忆，不注入秘密结论。
export async function requestSecrecy(c: Ctx, asker: NpcId, k: NpcId, matter: SensitiveMatter): Promise<void> {
  setCooldown(c, asker, `secrecy.${k}`, 12);
  const scene = c.state.actors[k].scene;
  const reqObs = emitObservation(c, k, { actors: [asker], scene, intendedPrivate: true, sourceKind: "secrecy_request", asker });
  const prior = observationsOf(c, k).filter((o) => o.actors.some((a) => matter.about.includes(a) || a === asker));
  const allCues = [...new Set(prior.flatMap((o) => o.cues).concat(reqObs.cues))];
  const wmap = judgeWeights(allCues);
  const judged = await resolveDecision(c, {
    trigger: "witness_judge", npc: k,
    question: `你刚收到：${reqObs.text} 再结合你自己先前看到的，你怎么理解？不要把对方没说明的事当成事实。`,
    options: [
      { id: "ordinary", label: "也许只是对方不想被议论", consequence: "不必往深处想", weight: wmap.ordinary },
      { id: "seems_off", label: "更觉得有点不对劲，但仍说不准", consequence: "记下这个疑点", weight: wmap.seems_off },
      { id: "guessed_hidden", label: "猜对方在隐瞒什么不愿公开的往来", consequence: "这是你自己的猜测", weight: wmap.guessed_hidden },
    ],
  });
  const kind = (["ordinary", "seems_off", "guessed_hidden"] as BeliefKind[]).includes(judged.choice as BeliefKind) ? judged.choice as BeliefKind : "ordinary";
  upsertBelief(c, {
    npc: k, about: [...matter.about], topic: matter.topic, kind,
    confidence: kind === "ordinary" ? 0.5 : kind === "seems_off" ? 0.62 : 0.75,
    source: "judgment", tick: c.state.tick, text: beliefText(kind, matter.about, k), fromObservation: reqObs.id,
  });
  maybeMarkKnower(c, k, matter.about, kind);
  const pr = clamp(0.25 + 0.35 * aff(c, k, asker) / 100 + 0.25 * trust(c, k, asker) / 100 + 0.2 * (inner(c, k).traits.discretion - 50) / 50 - 0.3 * grv(c, k, asker) / 100, 0.05, 0.9);
  const dec = await resolveBinary(c, {
    npc: k, trigger: "promise_secrecy", pRule: pr,
    question: `${NAME(asker)}拜托你别把刚才看到的事、或对方提到的那件事说出去。你答应吗？对方没有把事情的结论告诉你。`,
    yes: { id: "promise", label: "答应不外传", consequence: "记下你对对方的保密承诺；你自己怎么理解那件事仍是你的看法" },
    no: { id: "refuse", label: "含糊其辞，不给承诺", consequence: "对方会紧张、对你略有怨气" },
  });
  if (dec.yes) {
    addCommitment(c, "keep_secret", k, asker, 1e9, { matterId: matter.id }, []);
    logEvent(c, "secret_promised", [asker, k], `${NAME(asker)}拜托${NAME(k)}别把刚才看到的、或自己提到的那件事说出去，${NAME(k)}答应了。`, { p: dec.p, roll: dec.roll, outcome: "promised", valence: 0.1 });
  } else {
    feel(c, asker, { stress: 5 });
    bump(c, asker, k, { grv: 3 });
    logEvent(c, "secret_refused", [asker, k], `${NAME(asker)}拜托${NAME(k)}别把刚才的事说出去，对方含糊其辞，没有给承诺。`, { p: dec.p, roll: dec.roll, outcome: "refused", valence: -0.3 });
  }
}

// --- 邀请 ---------------------------------------------------------------
function nextAppointmentTick(c: Ctx): number {
  return c.state.period === "evening" ? c.state.tick + 2 : c.state.tick + 1;
}
async function invite(c: Ctx, from: NpcId, to: NpcId, act: InviteActivity): Promise<void> {
  setCooldown(c, from, `invite.${act}.${to}`, 8);
  const t = inner(c, to);
  const lessonBlocked = act === "lesson" && goldOf(c.state, to) < 50;
  const clintOut = to === "clint" && hasIntent(c, "clint", "come_out_of_the_forge");
  const prob = lessonBlocked ? 0 : clamp(
    0.42 + 0.35 * aff(c, to, from) / 100 + 0.2 * trust(c, to, from) / 100 - 0.3 * grv(c, to, from) / 100
      + 0.22 * (t.traits.sociability - 20) / 70 - 0.08 * t.stress / 100
      + (clintOut ? 0.18 : to === "clint" ? -0.18 : 0)
      + (act === "lesson" ? -0.05 : 0) + (act === "exhibit" ? 0.06 : 0)
      + (hasIntent(c, to, "seek_company") ? 0.1 : 0) - (hasIntent(c, to, "keep_to_self") ? 0.12 : 0),
    0.06, 0.88);
  const actName = act === "exhibit" ? "看她的作品展示" : act === "lesson" ? "来上一节课" : "去酒馆坐坐";
  const dec = await resolveBinary(c, {
    npc: to, trigger: "invite", pRule: prob,
    question: `${NAME(from)}邀你${actName}。你答应吗？`,
    yes: { id: "accept", label: "答应", consequence: "约好下个时段见面" },
    no: { id: "decline", label: "婉拒", consequence: "对方可能有点失落" },
  });
  const r = dec.roll;
  let due = nextAppointmentTick(c);
  let scene: SceneId = act === "drink" ? "saloon" : "square";
  if (act === "drink") due = periodIdx(due) === 2 ? due : tickOf(dayOf(due) + (periodIdx(due) > 2 ? 1 : 0), "evening");
  if (dec.yes) {
    c.social.invitations.push({ id: nid(c.social, "inv"), from, to, activity: act, scene, dueTick: due, status: "accepted", secret: false });
    logEvent(c, "invite_accepted", [from, to], `${NAME(from)}邀${NAME(to)}${actName}，${NAME(to)}答应了。`, { p: prob, roll: r, outcome: act, valence: 0.3 });
  } else {
    feel(c, from, { stress: 2, mood: -2 });
    bump(c, from, to, { grv: PERSONAS[from].traits.pride > 60 ? 2 : 0, aff: -1 });
    logEvent(c, "invite_declined", [from, to], lessonBlocked ? `${NAME(from)}想请${NAME(to)}上课，对方囊中羞涩，没有应下。` : `${NAME(from)}邀${NAME(to)}${actName}，${NAME(to)}婉拒了。`, { p: prob, roll: r, outcome: act, valence: -0.2 });
  }
}

// --- 私下约见 ---------------------------------------------------------------
const TYPICAL: Record<NpcId, SceneId[]> = {
  pierre: ["store", "store", "saloon"], marnie: ["ranch", "ranch", "square"], shane: ["ranch", "saloon", "saloon"], gus: ["saloon", "saloon", "saloon"],
  clint: ["forge", "forge", "forge"], leah: ["square", "square", "saloon"], penny: ["square", "square", "square"], lewis: ["square", "square", "saloon"],
};
/** 某场景是否为「旁观 NPC」全天典型工位（例如克林特的铁匠铺、格斯的酒馆）。这类地点不应被当成「不太会碰到外人」的私下见面处。 */
const WORK_SCENES: SceneId[] = ["forge", "saloon", "store"];

export function isAllDayWorkplace(scene: SceneId, except: NpcId[] = ["lewis", "marnie"]): boolean {
  // 只把真正的工位（铁匠铺、酒馆、杂货店）当成「全天工作地」；广场即使常有人待着也不是工位。
  if (!WORK_SCENES.includes(scene)) return false;
  return NPCS.some((id) => {
    if (except.includes(id)) return false;
    const slots = TYPICAL[id];
    return slots.length > 0 && slots.every((x) => x === scene);
  });
}

export function pickPrivateScene(c: Ctx, due: number): SceneId {
  const pi = Math.min(2, periodIdx(due));
  const scores = SCENES.map((s) => {
    let occ = 0;
    for (const id of NPCS) {
      if (id === "lewis" || id === "marnie") continue;
      let at = TYPICAL[id][pi]!;
      if ((id === "pierre" || id === "leah") && pi === 2) at = dayOf(due) % 2 === 1 ? (id === "pierre" ? "saloon" : "square") : (id === "pierre" ? "square" : "saloon");
      if (id === "penny" && pi === 1 && dayOf(due) % 2 === 0) at = "farm";
      if (at === s) occ++;
    }
    const recent = c.social.lastMeetingScenes.filter((x) => x === s).length;
    // 想见的心越急、越不怕被撞见：占用人数的权重随欲望降低
    const risk = clamp(Math.max(inner(c, "lewis").desire, inner(c, "marnie").desire), 0, 1);
    let score = -occ * (1.3 - risk) + roll(c) * (0.9 + risk) - recent * 0.6;
    // 旁人全天工位（铁匠铺/酒馆）即使空闲分也压到几乎选不中，避免被当成私密地点。
    if (isAllDayWorkplace(s)) score -= 1000;
    return { s, score };
  }).sort((a, b) => b.score - a.score);
  return scores[0]!.s;
}
async function proposeMeeting(c: Ctx, asker: NpcId, other: NpcId): Promise<void> {
  setCooldown(c, asker, "meet", 4);
  const o = inner(c, other);
  const p = clamp(0.3 + 0.5 * aff(c, other, asker) / 100 + 0.2 * trust(c, other, asker) / 100 - 0.4 * grv(c, other, asker) / 100 - 0.2 * o.stress / 100, 0.05, 0.9);
  const dec = await resolveBinary(c, {
    npc: other, trigger: "propose_meeting", pRule: p,
    question: `${NAME(asker)}想私下见你一面。你答应吗？`,
    yes: { id: "accept", label: "答应见面", consequence: "约到一个较少人的地方" },
    no: { id: "decline", label: "这回不答应", consequence: "对方会失落" },
  });
  const r = dec.roll;
  if (dec.yes) {
    const due = nextAppointmentTick(c);
    const scene = pickPrivateScene(c, due);
    c.social.invitations.push({ id: nid(c.social, "inv"), from: asker, to: other, activity: "meet", scene, dueTick: due, status: "accepted", secret: true });
    logEvent(c, "meeting_arranged", [asker, other], `${NAME(asker)}递了话，约${NAME(other)}到${SCENE_ZH[scene]}私下见一面，${NAME(other)}应了。`, { p, roll: r, outcome: scene, valence: 0.2 });
  } else {
    feel(c, asker, { stress: 3, mood: -3 });
    setCooldown(c, other, "meet", 4);
    logEvent(c, "meeting_declined", [asker, other], `${NAME(asker)}想约${NAME(other)}私下见面，${NAME(other)}这回没答应。`, { p, roll: r, outcome: "declined", valence: -0.2 });
  }
}
const SCENE_ZH: Record<string, string> = { farm: "农场", store: "杂货店", ranch: "牧场", saloon: "酒馆", forge: "铁匠铺", square: "广场" };

// --- 违约（由 policy 调用） -----------------------------------------------
export function markPromiseBroken(c: Ctx, cm: { id: string; status: string; to: NpcId; witnesses: NpcId[] }): void {
  cm.status = "broken";
}

// ---------------------------------------------------------------------------------------------------------------------
// 时段开始：爽约判定
export function flakeCheck(c: Ctx): void {
  for (const inv of c.social.invitations) {
    if (inv.status !== "accepted" || inv.dueTick !== c.state.tick) continue;
    const t = inner(c, inv.to).traits.reliability;
    const flake = roll(c) < (1 - t / 100) * 0.5;
    const busy = c.state.actors[inv.to].busy || c.state.actors[inv.from].busy;
    if (flake || busy) {
      inv.status = "missed";
      if (inv.activity !== "meet") {
        bump(c, inv.from, inv.to, { grv: 6, trust: -4 });
        feel(c, inv.from, { mood: -5, stress: 3 });
        logEvent(c, "invite_missed", [inv.from, inv.to], `${NAME(inv.to)}答应了${NAME(inv.from)}的邀请，却没有出现。`, { outcome: inv.activity, valence: -0.5 });
        if (inv.activity === "exhibit" && roll(c) < 0.75) startRumorLogged(c, "leah_snubbed", "leah", [inv.to], inv.from, false);
      } else {
        logEvent(c, "meeting_missed", [inv.from, inv.to], `原定的私下见面没有成行。`, { outcome: "missed", valence: -0.1 });
      }
    }
  }
}

// 时段结束：约会结算 + 见证 + 传话
export async function resolutionRound(c: Ctx): Promise<void> {
  for (const inv of c.social.invitations) {
    if (inv.status !== "accepted" || inv.dueTick !== c.state.tick) continue;
    const here = c.state.actors[inv.from].scene === inv.scene && c.state.actors[inv.to].scene === inv.scene;
    if (!here) { inv.status = "missed"; continue; }
    inv.status = "done";
    const pair: NpcId[] = [inv.from, inv.to];
    if (inv.activity === "exhibit") {
      feel(c, inv.from, { mood: 8, stress: -3 }); feel(c, inv.to, { mood: 2 });
      bump(c, inv.from, inv.to, { aff: 5, trust: 2 }); bump(c, inv.to, inv.from, { aff: 3 });
      logEvent(c, "exhibit_attended", pair, `${NAME(inv.to)}来看了${NAME(inv.from)}的作品，莉亚心里亮了一点。`, { outcome: "done", valence: 0.6 });
    } else if (inv.activity === "drink") {
      feel(c, inv.from, { mood: 3 }); feel(c, inv.to, { mood: 4, stress: -4 });
      bump(c, inv.from, inv.to, { aff: 4, trust: 1 }); bump(c, inv.to, inv.from, { aff: 4 });
      logEvent(c, "drink_together", pair, `${NAME(inv.to)}被${NAME(inv.from)}拉去酒馆坐了一会儿。`, { outcome: "done", valence: 0.5 });
    } else if (inv.activity === "lesson") {
      const res = execLedger(c, inv.to, { id: "tutor", rule: "tutor", args: {} });
      if (res.ok) {
        feel(c, "penny", { mood: 5, stress: -3 });
        bump(c, "penny", inv.to, { aff: 3, trust: 2 });
        logEvent(c, "lesson_taken", pair, `${NAME(inv.to)}付了课酬，在广场上了佩妮的一堂课。`, { outcome: "done", valence: 0.5 });
      } else {
        inv.status = "missed";
      }
    } else if (inv.activity === "meet") {
      for (const x of pair) { feel(c, x, { mood: 8, stress: -6 }); inner(c, x).desire = 0; setCooldown(c, x, "meet", 8); }
      bump(c, "lewis", "marnie", { aff: 3, trust: 2 }); bump(c, "marnie", "lewis", { aff: 3, trust: 2 });
      c.social.lastMeetingScenes.push(inv.scene);
      if (c.social.lastMeetingScenes.length > 3) c.social.lastMeetingScenes.shift();
      logEvent(c, "secret_meeting", pair, `刘易斯和玛妮在${SCENE_ZH[inv.scene]}私下见了一面。`, { outcome: inv.scene, valence: 0.6 });
      await noticeEvent(c, { actors: pair, scene: inv.scene, intendedPrivate: true, sourceKind: "private_meeting" });
    }
  }
  await gossipRound(c);
}

// ---------------------------------------------------------------------------------------------------------------------
// 夜间：义务到期、漂移、衰减
export function nightlyEngine(c: Ctx): void {

  const day = c.state.day;
  const shane = inner(c, "shane");
  for (const cm of c.social.commitments) {
    if (cm.status !== "open") continue;
    if (cm.kind === "no_drink" && cm.dueTick <= c.state.tick) {
      if (cm.detail.decided === undefined) cm.status = "void"; // 当晚没有机会喝（没钱/没去），不算守约也不算违约
      else cm.status = cm.detail.decided === "kept" ? "kept" : "broken";
    }
    if (cm.kind === "tab" && cm.dueTick <= c.state.tick) {
      const overdue = Number(cm.detail.overdueDays ?? 0) + 1;
      cm.detail.overdueDays = overdue;
      bump(c, "gus", "shane", { grv: 3, trust: -2 });
      if (overdue >= 3) {
        cm.status = "defaulted";
        bump(c, "gus", "shane", { grv: 10, trust: -15 });
        driftTrait(c, "shane", "reliability", -2);
        logEvent(c, "tab_defaulted", ["shane", "gus"], `谢恩赊的账拖了三天还没还，格斯把这笔记成了坏账。`, { outcome: "defaulted", valence: -0.7 });
        const ru = startRumorLogged(c, "shane_unpaid_tab", "shane", ["gus"], "gus", false);
        if (inner(c, "gus").traits.discretion > 80) ru.strength = 0.5;
      }
    }
  }
  // 饮酒天数与特质漂移
  if (shane.drankToday) {
    shane.drinkStreak += 1;
  } else shane.drinkStreak = 0;
  shane.drankToday = false;
  if (shane.drinkStreak >= 3) driftTrait(c, "shane", "reliability", -0.8);
  shane.baseStress = clamp(PERSONAS.shane.stress + Math.min(20, shane.drinkStreak * 4));
  if (shane.drinkStreak >= 3) logEvent(c, "drinking_streak", ["shane"], `谢恩已经连着${shane.drinkStreak}天去喝酒了。`, { outcome: String(shane.drinkStreak), valence: -0.3, memoryFor: ["shane"] });
  // 玛妮操心：看到谢恩连喝就涨，平时衰减
  const marnie = inner(c, "marnie");
  if (shane.drinkStreak >= 2) driftTrait(c, "marnie", "worry", 1.5);
  else marnie.traits.worry += (marnie.baseTraits.worry - marnie.traits.worry) * 0.1;
  // 心情/压力回归基线
  for (const id of NPCS) {
    const n = inner(c, id);
    n.mood = clamp(n.mood + (n.baseMood - n.mood) * 0.25);
    n.stress = clamp(n.stress + (n.baseStress - n.stress) * 0.25);
    n.desire = id === "lewis" ? Math.min(1, n.desire + 0.12) : id === "marnie" ? Math.min(1, n.desire + 0.06) : n.desire;
    n.face = clamp(n.face + 2);
  }
  // 关系衰减
  for (const [k, r] of Object.entries(c.social.rel)) {
    r.grievance = Math.round(r.grievance * 0.93 * 100) / 100;
    r.trust += (r.baseTrust - r.trust) * 0.04;
    const cur = c.side.relationships[k] ?? 0;
    c.side.relationships[k] = cur + (r.baseAffection - cur) * 0.02;
  }
  // 共同经历淡化、流言衰减
  for (const m of c.social.memories) m.weight *= 0.85;
  for (const r of c.social.rumors) r.strength *= 0.85;
  c.social.rumors = c.social.rumors.filter((r) => r.strength >= 0.08);
  if (c.social.memories.length > 600) c.social.memories = c.social.memories.filter((m) => m.weight > 0.05);
  const s = inner(c, "shane");
  s.missedShiftToday = false;
  s.workedToday = false;
  s.hungoverWorkToday = false;
  s.ranchNeglectedToday = false;
  void day; void rk;
}
