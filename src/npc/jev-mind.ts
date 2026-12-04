/** JevMind：调用 Jev 拿概率，再用引擎 roll 采样。失败回退 RuleMind。台词/散文回顾走 textMind（默认 RuleMind）。 */
import { questionsForOptions, redactSecrets, uniqueOptions, type JevAnswer, type JevClient, HttpJevClient } from "./jev-client.ts";
import { RuleMind } from "./mind.ts";
import { SCENE_ZH } from "./observe.ts";
import { normalizeProbabilities, sampleFromProbabilities, weightsToProbabilities } from "./sample.ts";
import type {
  DecideRequest, DecideResponse, NpcMind, ReflectRequest, ReflectResponse, SpeakRequest,
} from "./types.ts";

export interface JevCallLog {
  at: number;
  npc: string;
  trigger: string;
  status: "ok" | "error" | "timeout" | "invalid";
  durationMs: number;
  fellBack: boolean;
  error?: string;
}

export interface JevMindOptions {
  client?: JevClient;
  fallback?: NpcMind;
  textMind?: NpcMind;
  timeoutMs?: number;
  log?: (l: JevCallLog) => void;
}

export class JevMind implements NpcMind {
  readonly name = "JevMind";
  readonly calls: JevCallLog[] = [];
  private client: JevClient;
  private fb: NpcMind;
  private text: NpcMind;
  private log?: (l: JevCallLog) => void;

  constructor(opts: JevMindOptions = {}) {
    this.client = opts.client ?? new HttpJevClient({ timeoutMs: opts.timeoutMs });
    this.fb = opts.fallback ?? new RuleMind();
    this.text = opts.textMind ?? this.fb;
    this.log = opts.log;
  }

  stats() {
    const by: Record<string, number> = {};
    let ms = 0, fb = 0;
    for (const c of this.calls) { by[c.status] = (by[c.status] ?? 0) + 1; ms += c.durationMs; if (c.fellBack) fb++; }
    return { calls: this.calls.length, byStatus: by, totalMs: ms, fallbacks: fb, text: this.text.stats?.() };
  }

  async decide(req: DecideRequest): Promise<DecideResponse> {
    const reqU = { ...req, options: uniqueOptions(req.options) };
    if (reqU.options.length === 0) return { choice: "", reason: "没有可选项", source: "jev" };
    const t0 = Date.now();
    try {
      const input = buildJevInput(reqU);
      const questions = questionsForOptions(reqU.trigger, reqU.question, reqU.options);
      const answers = await this.client.decide(input, questions);
      const probs = probabilitiesFromAnswers(answers, reqU);
      if (!probs) {
        this.push({ at: t0, npc: req.npc, trigger: req.trigger, status: "invalid", durationMs: Date.now() - t0, fellBack: true, error: "无法从 Jev 答案得到合法概率" });
        return this.fallback(req, "Jev 概率无效，回退规则");
      }
      // 只用 probabilities / probability，不用 Jev 返回的 choice 字段
      const choice = sampleFromProbabilities(reqU.options.map((o) => o.id), probs, reqU.roll);
      this.push({ at: t0, npc: reqU.npc, trigger: reqU.trigger, status: "ok", durationMs: Date.now() - t0, fellBack: false });
      const bits = reqU.options.map((o) => `${o.id}=${(probs[o.id] ?? 0).toFixed(2)}`).join(", ");
      return { choice, reason: `Jev 概率采样（${bits}）`, source: "jev", probabilities: probs };
    } catch (e) {
      const msg = redactSecrets(e instanceof Error ? e.message : String(e));
      const timeout = /timeout/i.test(msg);
      this.push({ at: t0, npc: reqU.npc, trigger: reqU.trigger, status: timeout ? "timeout" : "error", durationMs: Date.now() - t0, fellBack: true, error: msg.slice(0, 200) });
      return this.fallback(reqU, timeout ? "Jev 超时，回退规则" : "Jev 不可用，回退规则");
    }
  }

  private async fallback(req: DecideRequest, note: string): Promise<DecideResponse> {
    const f = await this.fb.decide(req);
    return { ...f, source: "fallback", note, probabilities: f.probabilities ?? weightsToProbabilities(req.options) };
  }

  reflect(req: ReflectRequest): Promise<ReflectResponse> {
    return this.text.reflect(req);
  }
  speak(req: SpeakRequest): Promise<string> {
    return this.text.speak(req);
  }
  async close(): Promise<void> {
    await this.text.close?.();
    await this.fb.close?.();
  }

  private push(l: JevCallLog): void {
    this.calls.push(l);
    this.log?.(l);
  }
}

function probabilitiesFromAnswers(answers: JevAnswer[], req: DecideRequest): Record<string, number> | null {
  const ids = req.options.map((o) => o.id);
  const ans = answers[0];
  if (!ans) return null;
  if (ans.type === "predicate") {
    if (ids.length !== 2 || typeof ans.probability !== "number" || !Number.isFinite(ans.probability)) return null;
    const p = Math.max(0, Math.min(1, ans.probability));
    return { [ids[0]!]: p, [ids[1]!]: 1 - p };
  }
  if (ans.type === "choice") {
    const raw: Record<string, number> = {};
    for (const id of ids) raw[id] = ans.probabilities[id] ?? 0;
    return normalizeProbabilities(ids, raw);
  }
  return null;
}

export interface JevInputOptions {
  /** 默认 true：在选项里附上引擎权重和归一化先验 */
  includePriors?: boolean;
}

function fmtW(n: number): string {
  return (Math.round(n * 1000) / 1000).toFixed(3);
}

/** 只拼这个 NPC 自己的上下文、观察、看法和合法选项。不塞别人的私密记忆或全局秘密结论。 */
export function buildJevInput(req: DecideRequest, opts: JevInputOptions = {}): string {
  const includePriors = opts.includePriors !== false;
  const v = req.view;
  const scene = SCENE_ZH[v.scene] ?? v.scene;
  const priors = weightsToProbabilities(req.options);
  const lines: string[] = [
    `你是${v.self.name}（${v.self.role}）。`,
    `自我认知：${v.self.selfImage}`,
    `心情 ${v.self.mood}，压力 ${v.self.stress}。性格要点：守信 ${v.self.traits.reliability}，面子 ${v.self.traits.pride}，社交 ${v.self.traits.sociability}，口风 ${v.self.traits.discretion}，操心 ${v.self.traits.worry}。`,
    `现在是第${v.day}天，${v.period}，在${scene}。`,
    `在场的人：${v.facts.present.length ? v.facts.present.join("、") : "没有别人"}。身上的钱：${v.facts.gold}。`,
    `今天的意图：${v.facts.myIntentToday ?? "还没有"}。`,
  ];
  if (v.observationsRecent.length) {
    lines.push("你自己看到或遇到的事（只是观察，不是已经定性的结论）：");
    for (const o of v.observationsRecent) lines.push(`- ${o.text}`);
  }
  if (v.beliefs.length) {
    lines.push("你目前自己形成的看法（不是别人告诉你「事实」就一定是真的）：");
    for (const b of v.beliefs) lines.push(`- ${b.text}（把握 ${b.confidence.toFixed(2)}，来源 ${b.source}）`);
  }
  if (v.rumorsIHeard.length) {
    lines.push("你听过的传言（只是听说，可信度不一）：");
    for (const r of v.rumorsIHeard) lines.push(`- ${r.text}（可信度 ${r.credibility}${r.heardFrom ? "，听" + r.heardFrom + "说的" : "，自己起的头"}）`);
  }
  if (v.todaysEvents.length) {
    lines.push("今天发生在你身上的事：");
    for (const e of v.todaysEvents) lines.push(`- ${e}`);
  }
  if (v.facts.openCommitments.length) {
    lines.push("你眼下的承诺/义务（只记你答应过或别人向你答应过的事，不解释未向你说明的内容）：");
    for (const cm of v.facts.openCommitments) {
      lines.push(`- ${cm.kind}：${cm.from} → ${cm.to}（约第${cm.dueDay}天）`);
    }
  }
  lines.push("你对其他人的看法：");
  for (const r of v.relationships) {
    const mem = r.sharedMemories.length ? ` 共同记得：${r.sharedMemories.join("；")}` : "";
    lines.push(`- ${r.other}（${r.type}）：好感 ${r.affection}，信任 ${r.trust}，怨气 ${r.grievance}。${r.background}${mem}`);
  }
  if (v.memoryNote.text) lines.push(`记忆摘要（可能过时，事实以上面为准）：${v.memoryNote.text.slice(0, 400)}`);
  lines.push(`问题：${req.question}`);
  if (includePriors) {
    lines.push("引擎根据当前世界状态给每个选项的权重，以及归一化后的先验概率（权重/权重之和）。请把这些先验当作基准，再根据你自己的记忆和观察做调整：不要忽略权重，也不要在上下文明显相反时照抄先验。");
    lines.push("合法选项：");
    for (const o of req.options) {
      const pr = priors[o.id] ?? 0;
      lines.push(`- ${o.id}：${o.label}${o.consequence ? "（" + o.consequence + "）" : ""}；引擎权重 ${fmtW(o.weight)}，先验 ${fmtW(pr)}`);
    }
  } else {
    lines.push("合法选项：");
    for (const o of req.options) lines.push(`- ${o.id}：${o.label}${o.consequence ? "（" + o.consequence + "）" : ""}`);
  }
  return lines.join("\n");
}
