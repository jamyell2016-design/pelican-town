/** 通用社交动词：在现有劝说/邀请/保密/约见等之外，按当前结构化状态生成合法选项与权重，再由引擎抽样执行。
 * 不在决策时改写动词含义；不把「恋情」等情节结论写入对方记忆。 */
import { NPCS } from "../types.ts";
import { goldOf } from "../util.ts";
import { resolveBinary } from "./decide.ts";
import { beliefsOf } from "./observe.ts";
import { NAME, aff, bump, clamp, cooling, feel, grv, inner, logEvent, setCooldown, trust, addCommitment } from "./state.ts";
import type { Ctx } from "./state.ts";
import type { Belief, NpcId, Rumor } from "./types.ts";

export interface VerbCand { id: string; weight: number; run: () => Promise<void> | void }

const hasIntent = (c: Ctx, npc: NpcId, id: string): boolean => inner(c, npc).intent?.id === id;

export function rumorsInvolving(c: Ctx, person: NpcId): Rumor[] {
  return c.social.rumors.filter((r) => r.subject === person || r.others.includes(person));
}
function holdsRumor(r: Rumor, npc: NpcId): boolean {
  return Boolean(r.holders[npc]);
}
function oddBeliefsAbout(c: Ctx, holder: NpcId, someone: NpcId): Belief[] {
  return beliefsOf(c, holder).filter((b) => b.about.includes(someone) && (b.kind === "seems_off" || b.kind === "guessed_hidden"));
}

/** 追加到 socialRound 的候选里。已有的劝说/请汤/赊账/保密/邀请/约见不在这里重复。 */
export function extraSocialCandidates(c: Ctx, npc: NpcId, pres: NpcId[], q: number): VerbCand[] {
  const out: VerbCand[] = [];
  apologizeCands(c, npc, pres, q, out);
  denyCands(c, npc, pres, q, out);
  comeCleanCands(c, npc, pres, q, out);
  askHelpCands(c, npc, pres, q, out);
  coverCands(c, npc, pres, q, out);
  distanceCands(c, npc, pres, q, out);
  reconcileCands(c, npc, pres, q, out);
  return out;
}

// --- 道歉（通用：谁被对方记着怨气，都可以向在场的对方道歉；不再只限谢恩） ---
function apologizeCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  for (const o of pres) {
    const g = grv(c, o, npc);
    if (g < 8 || cooling(c, npc, `apologize.${o}`)) continue;
    const w = (0.16 + g / 110) * q * (hasIntent(c, npc, "keep_to_self") ? 0.55 : 1) * (hasIntent(c, npc, "dry_out") && npc === "shane" ? 1.3 : 1);
    out.push({ id: `apologize.${o}`, weight: w, run: () => doApologize(c, npc, o) });
  }
}

export async function doApologize(c: Ctx, asker: NpcId, o: NpcId): Promise<void> {
  setCooldown(c, asker, `apologize.${o}`, 8);
  const p = clamp(0.35 + (trust(c, o, asker) - 40) / 200 + 0.2 * aff(c, o, asker) / 100 - grv(c, o, asker) / 250, 0.1, 0.85);
  const dec = await resolveBinary(c, {
    npc: o, trigger: "apology", pRule: p,
    question: `${NAME(asker)}向你道了歉。你收下吗？`,
    yes: { id: "accept", label: "收下道歉", consequence: "怨气下降，对方心里松一点" },
    no: { id: "reject", label: "还没消气", consequence: "对方会更闷" },
  });
  if (dec.yes) {
    bump(c, o, asker, { grv: -12, trust: 3 });
    feel(c, asker, { stress: -4, mood: 3 });
    logEvent(c, "apology_accepted", [asker, o], `${NAME(asker)}向${NAME(o)}道了歉，${NAME(o)}收下了。`, { p: dec.p, roll: dec.roll, outcome: "accepted", valence: 0.4 });
  } else {
    feel(c, asker, { stress: 2 });
    logEvent(c, "apology_rejected", [asker, o], `${NAME(asker)}向${NAME(o)}道歉，${NAME(o)}还没消气。`, { p: dec.p, roll: dec.roll, outcome: "rejected", valence: -0.2 });
  }
}

// --- 否认：在场的人拿着关于我的传言或「有点不对劲」的看法时，我可以否认（不注入情节结论） ---
function denyCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  const n = inner(c, npc);
  for (const o of pres) {
    if (cooling(c, npc, `deny.${o}`)) continue;
    const ru = rumorsInvolving(c, npc).some((r) => holdsRumor(r, o));
    const bel = oddBeliefsAbout(c, o, npc);
    if (!ru && bel.length === 0) continue;
    const w = (0.22 + n.traits.pride / 160 + (n.face < 60 ? 0.15 : 0) + n.stress / 250) * q * (hasIntent(c, npc, "keep_face") ? 1.4 : 1);
    out.push({ id: `deny.${o}`, weight: w, run: () => doDeny(c, npc, o) });
  }
}

export async function doDeny(c: Ctx, asker: NpcId, o: NpcId): Promise<void> {
  setCooldown(c, asker, `deny.${o}`, 8);
  const bel = oddBeliefsAbout(c, o, asker);
  const conf = Math.max(0, ...bel.map((b) => b.confidence));
  const p = clamp(0.28 + trust(c, o, asker) / 220 + aff(c, o, asker) / 180 - conf * 0.25 - grv(c, o, asker) / 200, 0.08, 0.8);
  const dec = await resolveBinary(c, {
    npc: o, trigger: "deny", pRule: p,
    question: `${NAME(asker)}否认了你听到或觉得不对劲的那些事，说不是那么回事。你信这一回吗？`,
    yes: { id: "believe", label: "先信这一回", consequence: "你对那件事的把握会下降" },
    no: { id: "doubt", label: "心里还是存疑", consequence: "你更不肯放下这个疑点" },
  });
  if (dec.yes) {
    for (const r of rumorsInvolving(c, asker)) {
      const h = r.holders[o];
      if (h) h.cred = Math.max(0.08, h.cred * 0.55);
    }
    for (const b of bel) {
      b.confidence = Math.max(0.15, b.confidence * 0.6);
      if (b.confidence < 0.4 && b.kind === "guessed_hidden") b.kind = "seems_off";
      else if (b.confidence < 0.28) b.kind = "ordinary";
    }
    feel(c, asker, { stress: -3 });
    bump(c, o, asker, { trust: 1 });
    logEvent(c, "denied_accepted", [asker, o], `${NAME(asker)}向${NAME(o)}否认了刚才传到耳朵里的话，说不是那么回事。${NAME(o)}先信了这一回。`, { p: dec.p, roll: dec.roll, outcome: "accepted", valence: 0.15 });
  } else {
    for (const b of bel) b.confidence = Math.min(0.95, b.confidence + 0.08);
    bump(c, o, asker, { trust: -1 });
    feel(c, asker, { stress: 2 });
    logEvent(c, "denied_rejected", [asker, o], `${NAME(asker)}向${NAME(o)}否认刚才那些话，${NAME(o)}心里还是存疑。`, { p: dec.p, roll: dec.roll, outcome: "rejected", valence: -0.15 });
  }
}

// --- 摊牌：当事人把「有些不愿张扬的事」向可能注意到或已有疑点的人摊开，不把秘密结论说成事实 ---
function comeCleanCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  const n = inner(c, npc);
  const targets = new Set<NpcId>();
  for (const matter of c.social.sensitive.filter((m) => m.owners.includes(npc))) {
    for (const o of pres) {
      if (o === npc) continue;
      if (matter.possiblyNoticed.includes(o) || oddBeliefsAbout(c, o, npc).length) targets.add(o);
    }
  }
  for (const r of rumorsInvolving(c, npc)) {
    if (r.kind !== "lewis_marnie_meeting" && r.kind !== "shane_broke_promise") continue;
    if (!(r.subject === npc || r.others.includes(npc))) continue;
    for (const o of pres) if (holdsRumor(r, o)) targets.add(o);
  }
  for (const o of targets) {
    if (cooling(c, npc, `come_clean.${o}`)) continue;
    const guessed = oddBeliefsAbout(c, o, npc).some((b) => b.kind === "guessed_hidden") || rumorsInvolving(c, npc).some((r) => holdsRumor(r, o) && r.claim === "guessed_hidden");
    const w = (0.16 + n.stress / 180 + (100 - n.face) / 250) * (guessed ? 1.5 : 1) * q * (hasIntent(c, npc, "keep_to_self") ? 0.4 : 1) * (hasIntent(c, npc, "keep_face") ? 0.7 : 1);
    out.push({ id: `come_clean.${o}`, weight: w, run: () => doComeClean(c, npc, o) });
  }
}

export async function doComeClean(c: Ctx, asker: NpcId, o: NpcId): Promise<void> {
  setCooldown(c, asker, `come_clean.${o}`, 10);
  const p = clamp(0.3 + aff(c, o, asker) / 180 + trust(c, o, asker) / 200 + (inner(c, o).traits.discretion - 40) / 200 - grv(c, o, asker) / 180, 0.1, 0.85);
  const dec = await resolveBinary(c, {
    npc: o, trigger: "come_clean", pRule: p,
    question: `${NAME(asker)}把话摊开，说最近有些事不想再藏着，但没有把细节说成定论。你愿意听、也不去张扬吗？`,
    yes: { id: "hear", label: "听着，也不去张扬", consequence: "记下你愿意替对方把话按下；对方没把事情的结论告诉你" },
    no: { id: "recoil", label: "觉得不妥，不愿接这个话", consequence: "对方会更紧张" },
  });
  if (dec.yes) {
    feel(c, asker, { stress: -5, mood: 2 });
    bump(c, o, asker, { trust: 3, aff: 2 });
    bump(c, asker, o, { trust: 2, aff: 1 });
    if (!c.social.commitments.some((x) => x.kind === "keep_secret" && x.from === o && x.to === asker && x.status === "open")) {
      addCommitment(c, "keep_secret", o, asker, 1e9, { referred: "答应过把对方摊开的话说着" }, []);
    }
    logEvent(c, "came_clean", [asker, o], `${NAME(asker)}向${NAME(o)}把话摊开，说最近有些事不想再藏着，也没把详情说成定论。${NAME(o)}听着，答应不张扬。`, { p: dec.p, roll: dec.roll, outcome: "accepted", valence: 0.25 });
  } else {
    feel(c, asker, { stress: 4, mood: -2 });
    if (asker === "lewis") inner(c, "lewis").face = clamp(inner(c, "lewis").face - 4);
    bump(c, o, asker, { grv: 2 });
    for (const b of oddBeliefsAbout(c, o, asker)) b.confidence = Math.min(0.95, b.confidence + 0.06);
    logEvent(c, "come_clean_refused", [asker, o], `${NAME(asker)}想向${NAME(o)}把话摊开，${NAME(o)}觉得不妥，没有接这个话。`, { p: dec.p, roll: dec.roll, outcome: "refused", valence: -0.2 });
  }
}

// --- 求帮：压力高、手头紧或减班时向在场、关系还过得去的人求助（不涉及借钱） ---
function askHelpCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  const n = inner(c, npc);
  const cut = c.social.npcs.marnie.shiftsCutUntilDay >= c.state.day;
  const need = n.stress >= 50 || goldOf(c.state, npc) < 80 || (npc === "shane" && cut) || (npc === "marnie" && goldOf(c.state, "marnie") < 200);
  if (!need) return;
  for (const o of pres) {
    if (cooling(c, npc, `ask_help.${o}`)) continue;
    if (aff(c, npc, o) < 15 || grv(c, npc, o) >= 25) continue;
    const w = (0.2 + n.stress / 260 + (goldOf(c.state, npc) < 80 ? 0.16 : 0) + (cut && npc === "shane" ? 0.2 : 0)) * q * (hasIntent(c, npc, "seek_company") ? 1.25 : 1) * (hasIntent(c, npc, "keep_to_self") ? 0.4 : 1);
    out.push({ id: `ask_help.${o}`, weight: w, run: () => doAskHelp(c, npc, o) });
  }
}

export async function doAskHelp(c: Ctx, asker: NpcId, o: NpcId): Promise<void> {
  setCooldown(c, asker, `ask_help.${o}`, 8);
  const p = clamp(0.32 + aff(c, o, asker) / 160 + trust(c, o, asker) / 220 + (inner(c, o).traits.sociability - 30) / 200 - inner(c, o).stress / 250, 0.1, 0.88);
  const dec = await resolveBinary(c, {
    npc: o, trigger: "ask_help", pRule: p,
    question: `${NAME(asker)}向你求个帮忙（不是开口借钱，是想有人撑一把）。你愿意帮吗？`,
    yes: { id: "help", label: "帮一把", consequence: "对方压力会下降；你会略费一点心思" },
    no: { id: "refuse", label: "这回帮不上", consequence: "对方会更闷" },
  });
  if (dec.yes) {
    feel(c, asker, { stress: -5, mood: 3 });
    feel(c, o, { stress: 1 });
    bump(c, asker, o, { aff: 3, trust: 2 });
    bump(c, o, asker, { aff: 2, trust: 1 });
    logEvent(c, "help_accepted", [asker, o], `${NAME(asker)}向${NAME(o)}求了个帮忙，${NAME(o)}应了，对方心里松一点。`, { p: dec.p, roll: dec.roll, outcome: "accepted", valence: 0.3 });
  } else {
    feel(c, asker, { mood: -2, stress: 2 });
    logEvent(c, "help_refused", [asker, o], `${NAME(asker)}向${NAME(o)}求了个帮忙，${NAME(o)}这回帮不上。`, { p: dec.p, roll: dec.roll, outcome: "refused", valence: -0.2 });
  }
}

// --- 掩护：替关系不错、正被传言或疑点缠着的人挡一挡 / 答应把话按下 ---
function coverCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  const friends = new Set<NpcId>();
  for (const s of NPCS) {
    if (s === npc) continue;
    if (aff(c, npc, s) < 35 || grv(c, npc, s) >= 20) continue;
    const involved = rumorsInvolving(c, s).some((r) => holdsRumor(r, npc))
      || oddBeliefsAbout(c, npc, s).length > 0
      || c.social.sensitive.some((m) => m.owners.includes(s) && m.possiblyNoticed.includes(npc));
    if (involved) friends.add(s);
  }
  for (const s of friends) {
    const already = c.social.commitments.some((x) => x.kind === "keep_secret" && x.from === npc && x.to === s && x.status === "open");
    // 当事人在场：提出替对方把话按下
    if (pres.includes(s) && !already && !cooling(c, npc, `cover.${s}`)) {
      const w = (0.2 + aff(c, npc, s) / 250 + inner(c, npc).traits.discretion / 250) * q * (hasIntent(c, npc, "keep_to_self") ? 0.5 : 1);
      out.push({ id: `cover.${s}`, weight: w, run: () => doCoverSubject(c, npc, s) });
    }
    // 第三者在场：把关于朋友的话圆过去
    for (const t of pres) {
      if (t === s) continue;
      if (cooling(c, npc, `cover.${s}.${t}`)) continue;
      const tHolds = rumorsInvolving(c, s).some((r) => holdsRumor(r, t)) || oddBeliefsAbout(c, t, s).length > 0;
      if (!tHolds && !rumorsInvolving(c, s).some((r) => holdsRumor(r, npc))) continue;
      const w = (0.18 + aff(c, npc, s) / 280) * q;
      out.push({ id: `cover.${s}.${t}`, weight: w, run: () => doCoverToThird(c, npc, s, t) });
    }
  }
}

export async function doCoverSubject(c: Ctx, coverer: NpcId, subject: NpcId): Promise<void> {
  setCooldown(c, coverer, `cover.${subject}`, 10);
  const p = clamp(0.4 + aff(c, subject, coverer) / 160 + trust(c, subject, coverer) / 220, 0.15, 0.9);
  const dec = await resolveBinary(c, {
    npc: subject, trigger: "cover", pRule: p,
    question: `${NAME(coverer)}说愿意帮你把外面那些话按下，不跟着传。你接受这份帮忙吗？`,
    yes: { id: "accept", label: "接受", consequence: "对方答应替你把话按下" },
    no: { id: "decline", label: "不必了", consequence: "这回不领情" },
  });
  if (dec.yes) {
    if (!c.social.commitments.some((x) => x.kind === "keep_secret" && x.from === coverer && x.to === subject && x.status === "open")) {
      addCommitment(c, "keep_secret", coverer, subject, 1e9, { referred: "答应过帮对方把话按下" }, []);
    }
    feel(c, subject, { stress: -3, mood: 2 });
    feel(c, coverer, { stress: 1 });
    bump(c, subject, coverer, { aff: 3, trust: 3 });
    bump(c, coverer, subject, { aff: 2, trust: 2 });
    logEvent(c, "covered", [coverer, subject], `${NAME(coverer)}说愿意帮${NAME(subject)}把外面那些话按下，${NAME(subject)}领了这份情。`, { p: dec.p, roll: dec.roll, outcome: "accepted", valence: 0.3 });
  } else {
    feel(c, subject, { stress: 1 });
    logEvent(c, "cover_declined", [coverer, subject], `${NAME(coverer)}想帮${NAME(subject)}把话按下，${NAME(subject)}说不必了。`, { p: dec.p, roll: dec.roll, outcome: "declined", valence: -0.05 });
  }
}

export async function doCoverToThird(c: Ctx, coverer: NpcId, subject: NpcId, third: NpcId): Promise<void> {
  setCooldown(c, coverer, `cover.${subject}.${third}`, 8);
  const p = clamp(0.3 + aff(c, third, coverer) / 180 + trust(c, third, coverer) / 200 - grv(c, third, subject) / 160, 0.1, 0.85);
  const dec = await resolveBinary(c, {
    npc: third, trigger: "cover", pRule: p,
    question: `${NAME(coverer)}把关于${NAME(subject)}的话往轻处说，想替对方圆过去。你听进去吗？`,
    yes: { id: "ease", label: "把话听轻一点", consequence: "你对那件事的把握会下降" },
    no: { id: "hold", label: "还是按自己听到的来", consequence: "你不太吃这套" },
  });
  if (dec.yes) {
    for (const r of rumorsInvolving(c, subject)) {
      const h = r.holders[third];
      if (h) h.cred = Math.max(0.08, h.cred * 0.5);
    }
    for (const b of oddBeliefsAbout(c, third, subject)) {
      b.confidence = Math.max(0.15, b.confidence * 0.65);
      if (b.confidence < 0.4 && b.kind === "guessed_hidden") b.kind = "seems_off";
    }
    bump(c, coverer, subject, { aff: 2 });
    bump(c, subject, coverer, { aff: 2, trust: 2 });
    feel(c, coverer, { stress: 1 });
    logEvent(c, "covered_for", [coverer, subject, third], `${NAME(coverer)}跟${NAME(third)}把关于${NAME(subject)}的话往轻处说，替对方圆了过去。`, { p: dec.p, roll: dec.roll, outcome: "eased", valence: 0.2 });
  } else {
    logEvent(c, "cover_failed", [coverer, subject, third], `${NAME(coverer)}想跟${NAME(third)}把关于${NAME(subject)}的话圆过去，对方不太吃这套。`, { p: dec.p, roll: dec.roll, outcome: "held", valence: -0.1 });
  }
}

// --- 疏远：怨气或信任掉下来时，在场选择少来往（单方面） ---
function distanceCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  for (const o of pres) {
    if (cooling(c, npc, `distance.${o}`)) continue;
    const g = grv(c, npc, o);
    const t = trust(c, npc, o);
    if (g < 10 && t >= 40) continue;
    const w = (0.14 + g / 90 + Math.max(0, 45 - t) / 140) * q * (hasIntent(c, npc, "keep_to_self") ? 1.35 : 1);
    out.push({ id: `distance.${o}`, weight: w, run: () => doDistance(c, npc, o) });
  }
}

export function doDistance(c: Ctx, npc: NpcId, o: NpcId): void {
  setCooldown(c, npc, `distance.${o}`, 12);
  bump(c, npc, o, { aff: -4, trust: -2 });
  bump(c, o, npc, { grv: 2, aff: -1 });
  feel(c, npc, { stress: -1, mood: -1 });
  feel(c, o, { mood: -2 });
  logEvent(c, "distanced", [npc, o], `${NAME(npc)}不想再跟${NAME(o)}走得太近，最近打算少来往。`, { outcome: "cooled", valence: -0.25 });
}

/** 正在疏远时，不再主动邀请/约见对方。 */
export function isDistancing(c: Ctx, a: NpcId, b: NpcId): boolean {
  return cooling(c, a, `distance.${b}`) || cooling(c, b, `distance.${a}`);
}

// --- 和解：自己还记着怨气时，向在场的对方提出翻篇（受伤的一方也可发起，与道歉互补） ---
function reconcileCands(c: Ctx, npc: NpcId, pres: NpcId[], q: number, out: VerbCand[]): void {
  const n = inner(c, npc);
  for (const o of pres) {
    if (grv(c, npc, o) < 8) continue;
    if (cooling(c, npc, `reconcile.${o}`)) continue;
    const w = (0.16 + aff(c, npc, o) / 220 + n.traits.sociability / 220 - n.traits.pride / 280) * q * (hasIntent(c, npc, "seek_company") ? 1.3 : 1) * (hasIntent(c, npc, "keep_to_self") ? 0.45 : 1);
    out.push({ id: `reconcile.${o}`, weight: w, run: () => doReconcile(c, npc, o) });
  }
}

export async function doReconcile(c: Ctx, npc: NpcId, o: NpcId): Promise<void> {
  setCooldown(c, npc, `reconcile.${o}`, 8);
  const p = clamp(0.3 + aff(c, o, npc) / 160 + trust(c, o, npc) / 200 - grv(c, o, npc) / 180, 0.1, 0.85);
  const dec = await resolveBinary(c, {
    npc: o, trigger: "reconcile", pRule: p,
    question: `${NAME(npc)}想跟你把过节翻过去。你愿意和解吗？`,
    yes: { id: "accept", label: "和解", consequence: "双方怨气下降，信任回一点" },
    no: { id: "refuse", label: "还早", consequence: "过节还在" },
  });
  if (dec.yes) {
    bump(c, npc, o, { grv: -10, trust: 4, aff: 4 });
    bump(c, o, npc, { grv: -10, trust: 4, aff: 4 });
    feel(c, npc, { stress: -2, mood: 3 });
    feel(c, o, { stress: -2, mood: 2 });
    // 和解后不再处于「疏远」冷却
    inner(c, npc).cooldowns[`distance.${o}`] = 0;
    inner(c, o).cooldowns[`distance.${npc}`] = 0;
    logEvent(c, "reconciled", [npc, o], `${NAME(npc)}想跟${NAME(o)}把过节翻过去，${NAME(o)}答应和解。`, { p: dec.p, roll: dec.roll, outcome: "accepted", valence: 0.45 });
  } else {
    feel(c, npc, { mood: -2, stress: 1 });
    logEvent(c, "reconcile_refused", [npc, o], `${NAME(npc)}想跟${NAME(o)}和解，${NAME(o)}觉得还早。`, { p: dec.p, roll: dec.roll, outcome: "refused", valence: -0.15 });
  }
}
