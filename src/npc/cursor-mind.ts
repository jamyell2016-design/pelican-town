/** CursorSdkMind：每个 NPC 一个 Cursor 本地智能体，cwd 指向该 NPC 的记忆目录，智能体自己用文件工具读写 markdown 记忆。
 * 引擎每次只传只读 JSON 视图 + 合法选项；智能体只返回 JSON；引擎校验，非法/超时/失败/超预算 → 回退 RuleMind 并记日志。
 * 只在触发点调用：每日意图、夜间回顾、事件反应、台词。 */
import { NAME } from "./state.ts";
import { PERSONAS } from "./state.ts";
import { RuleMind } from "./mind.ts";
import type {
  DecideRequest, DecideResponse, MemoryStore, NpcId, NpcMind, ReflectRequest, ReflectResponse, SpeakRequest,
} from "./types.ts";

export interface RunLike {
  id: string;
  wait(): Promise<{ status: "finished" | "error" | "cancelled"; result?: string; error?: { message: string; code?: string }; durationMs?: number; usage?: { inputTokens: number; outputTokens: number; totalTokens: number } }>;
  cancel(): Promise<void>;
}
export interface AgentLike {
  agentId: string;
  send(message: string): Promise<RunLike>;
  [Symbol.asyncDispose](): Promise<void>;
}
export interface SdkLike {
  Agent: { create(opts: Record<string, unknown>): Promise<AgentLike> };
  /** 没启动的错误类（用于区分启动失败和启动后失败） */
  CursorAgentError?: new (...a: never[]) => Error;
}

export interface CallLog {
  at: number;
  npc: NpcId;
  trigger: string;
  agentId?: string;
  runId?: string;
  status: "ok" | "run_error" | "start_error" | "timeout" | "invalid" | "budget";
  durationMs: number;
  tokens?: number;
  fellBack: boolean;
  memoryChanged?: boolean;
  error?: string;
  raw?: string;
}

export interface CursorMindOptions {
  memory: MemoryStore;
  sdk?: SdkLike;
  model?: string;
  /** 由真实智能体驱动的 NPC；其余走规则（演示时只让 1–2 个 NPC 上 SDK） */
  npcs?: NpcId[];
  maxCalls?: number;
  maxDecide?: number;
  maxReflect?: number;
  maxSpeak?: number;
  concurrency?: number;
  timeoutMs?: number;
  fallback?: NpcMind;
  log?: (l: CallLog) => void;
}

export class CursorSdkMind implements NpcMind {
  readonly name = "CursorSdkMind";
  readonly calls: CallLog[] = [];
  private agents = new Map<NpcId, Promise<AgentLike>>();
  private sdkP: Promise<SdkLike> | undefined;
  private active = 0;
  private waiters: (() => void)[] = [];
  private used = { total: 0, decide: 0, reflect: 0, speak: 0 };
  private fb: NpcMind;
  private o: Required<Omit<CursorMindOptions, "sdk" | "npcs" | "fallback" | "log">> & { npcs?: NpcId[]; sdk?: SdkLike; log?: (l: CallLog) => void };

  constructor(opts: CursorMindOptions) {
    this.fb = opts.fallback ?? new RuleMind();
    this.o = {
      memory: opts.memory, sdk: opts.sdk, model: opts.model ?? process.env.PELICAN_MODEL ?? "grok-4.7", npcs: opts.npcs,
      maxCalls: opts.maxCalls ?? 24, maxDecide: opts.maxDecide ?? 12, maxReflect: opts.maxReflect ?? 8, maxSpeak: opts.maxSpeak ?? 4,
      concurrency: opts.concurrency ?? 2, timeoutMs: opts.timeoutMs ?? 120_000, log: opts.log,
    };
  }

  drives(npc: NpcId): boolean {
    return !this.o.npcs || this.o.npcs.includes(npc);
  }

  stats() {
    const by: Record<string, number> = {};
    let ms = 0, tokens = 0, changed = 0;
    for (const c of this.calls) { by[c.status] = (by[c.status] ?? 0) + 1; ms += c.durationMs; tokens += c.tokens ?? 0; if (c.memoryChanged) changed++; }
    return { calls: this.calls.length, byStatus: by, totalMs: ms, avgMs: this.calls.length ? Math.round(ms / this.calls.length) : 0, tokens, memoryChangedRuns: changed, used: { ...this.used }, agents: [...this.agents.keys()] };
  }

  private async sdk(): Promise<SdkLike> {
    if (this.o.sdk) return this.o.sdk;
    this.sdkP ??= import("@cursor/sdk").then((m) => m as unknown as SdkLike);
    return this.sdkP;
  }

  private agent(npc: NpcId): Promise<AgentLike> {
    let p = this.agents.get(npc);
    if (!p) {
      const cwd = this.o.memory.workdir(npc);
      if (!cwd) throw new Error("CursorSdkMind 需要文件型 MemoryStore（workdir）");
      p = this.sdk().then((s) => s.Agent.create({ model: { id: this.o.model }, local: { cwd }, name: `pelican-${npc}` }));
      this.agents.set(npc, p);
      p.catch(() => this.agents.delete(npc));
    }
    return p;
  }

  private async slot<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.o.concurrency) await new Promise<void>((r) => this.waiters.push(r));
    this.active++;
    try { return await fn(); } finally { this.active--; this.waiters.shift()?.(); }
  }

  private budgetOk(kind: "decide" | "reflect" | "speak"): boolean {
    const cap = kind === "decide" ? this.o.maxDecide : kind === "reflect" ? this.o.maxReflect : this.o.maxSpeak;
    return this.used.total < this.o.maxCalls && this.used[kind] < cap;
  }

  /** 发一次提示，等 JSON。失败返回 null 并写日志。 */
  private async ask(npc: NpcId, trigger: string, kind: "decide" | "reflect" | "speak", prompt: string, watchMemory: boolean, validate?: (o: Record<string, unknown>) => string | null): Promise<Record<string, unknown> | null> {
    if (!this.drives(npc)) return null;
    if (!this.budgetOk(kind)) { this.push({ at: Date.now(), npc, trigger, status: "budget", durationMs: 0, fellBack: true }); return null; }
    this.used.total++; this.used[kind]++;
    return this.slot(async () => {
      const t0 = Date.now();
      let agent: AgentLike | undefined;
      let run: RunLike | undefined;
      const before = watchMemory ? this.o.memory.fingerprint?.(npc) : undefined;
      const log = (p: Partial<CallLog> & { status: CallLog["status"] }) => {
        const changed = watchMemory && before !== undefined ? this.o.memory.fingerprint?.(npc) !== before : undefined;
        this.push({ at: t0, npc, trigger, agentId: agent?.agentId, runId: run?.id, durationMs: Date.now() - t0, fellBack: p.status !== "ok", memoryChanged: changed, ...p });
      };
      try {
        try {
          agent = await this.agent(npc);
          run = await agent.send(prompt);
        } catch (e) {
          // 没启动：CursorAgentError / 配置 / 鉴权问题
          log({ status: "start_error", error: errMsg(e) });
          return null;
        }
        let handle: ReturnType<typeof setTimeout> | undefined;
        const timer = new Promise<"timeout">((r) => { handle = setTimeout(() => r("timeout"), this.o.timeoutMs); });
        const res = await Promise.race([run.wait(), timer]).finally(() => clearTimeout(handle));
        if (res === "timeout") {
          await run.cancel().catch(() => undefined);
          log({ status: "timeout" });
          return null;
        }
        if (res.status !== "finished") {
          log({ status: "run_error", error: res.error?.message ?? res.status, tokens: res.usage?.totalTokens });
          return null;
        }
        const obj = extractJson(res.result ?? "");
        if (!obj) { log({ status: "invalid", raw: (res.result ?? "").slice(0, 300), tokens: res.usage?.totalTokens }); return null; }
        const bad = validate?.(obj) ?? null;
        if (bad) { log({ status: "invalid", error: bad, raw: (res.result ?? "").slice(0, 300), tokens: res.usage?.totalTokens }); return null; }
        log({ status: "ok", tokens: res.usage?.totalTokens, raw: (res.result ?? "").slice(0, 300) });
        return obj;
      } catch (e) {
        log({ status: "run_error", error: errMsg(e) });
        return null;
      }
    });
  }

  private push(l: CallLog): void {
    this.calls.push(l);
    this.o.log?.(l);
  }

  async decide(req: DecideRequest): Promise<DecideResponse> {
    const prompt = buildDecidePrompt(req);
    const obj = await this.ask(req.npc, req.trigger, "decide", prompt, false, (o) => (typeof o.choice === "string" && req.options.some((x) => x.id === o.choice) ? null : `choice=${String(o.choice)} 不在选项中`));
    if (obj) {
      return { choice: String(obj.choice), reason: String(obj.reason ?? "").slice(0, 200), say: typeof obj.say === "string" ? obj.say.slice(0, 120) : undefined, source: "cursor" };
    }
    const f = await this.fb.decide(req);
    return { ...f, source: "fallback", note: this.drives(req.npc) ? "SDK 不可用/非法，回退规则" : undefined };
  }

  async reflect(req: ReflectRequest): Promise<ReflectResponse> {
    const obj = await this.ask(req.npc, "nightly_reflect", "reflect", buildReflectPrompt(req), true, (o) => (typeof o.notes === "string" ? null : "缺少 notes"));
    if (obj) {
      return { notes: String(obj.notes).slice(0, 400), selfImage: typeof obj.selfImage === "string" ? obj.selfImage.slice(0, 300) : undefined, source: "cursor" };
    }
    const f = await this.fb.reflect(req);
    return { ...f, source: this.drives(req.npc) ? "fallback" : "rule" };
  }

  async speak(req: SpeakRequest): Promise<string> {
    const obj = await this.ask(req.npc, "speak", "speak", buildSpeakPrompt(req), false);
    if (obj && typeof obj.say === "string" && obj.say.trim()) return obj.say.trim().slice(0, 100);
    return this.fb.speak(req);
  }

  /** 释放所有智能体（SDK 要求 finally 里 dispose）。 */
  async close(): Promise<void> {
    const ps = [...this.agents.values()];
    this.agents.clear();
    for (const p of ps) {
      try {
        const a = await p;
        await a[Symbol.asyncDispose]();
      } catch { /* 创建失败的不用释放 */ }
    }
  }
}

function errMsg(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 300) : String(e).slice(0, 300);
}

export function extractJson(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/```(?:json)?/g, "");
  let depth = 0, start = -1;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "{") { if (depth === 0) start = i; depth++; }
    else if (ch === "}") {
      depth--;
      if (depth === 0 && start >= 0) {
        try { const o = JSON.parse(cleaned.slice(start, i + 1)); if (o && typeof o === "object") return o as Record<string, unknown>; } catch { /* 继续找下一个 */ }
        start = -1;
      }
    }
  }
  return null;
}

const HEAD = (npc: NpcId): string => `你是《鹈鹕镇》文字模拟里的 ${NAME(npc)}（${PERSONAS[npc].role}）。你的记忆文档在当前目录：profile.md（基础设定+自我认知）、relationships.md、memories.md。`;
const RULES = `硬性规则：事实以下面 JSON 的 facts / relationships 为准（来自游戏引擎，权威）；记忆文档可能过时。你不能决定任何行动的结果（是否违约、是否还钱、对方是否答应都由引擎掷骰），你只表达意图/反应。不要访问当前目录以外的文件。最后只输出一个 JSON 对象，不要有别的文字。`;

function buildDecidePrompt(req: DecideRequest): string {
  const opts = req.options.map((o) => ({ id: o.id, label: o.label, consequence: o.consequence }));
  return `${HEAD(req.npc)}\n${RULES}\n\n本次只读，不要修改任何文件（先快速看一眼 profile.md 和 relationships.md 即可）。\n\n触发：${req.trigger}\n问题：${req.question}\n\n只读视图(JSON)：\n${JSON.stringify(req.view)}\n\n可选项(JSON)：\n${JSON.stringify(opts)}\n\n输出格式：{"choice":"<选项 id>","reason":"<一句话理由，≤40 字>","say":"<可选，一句台词>"}`;
}
function buildReflectPrompt(req: ReflectRequest): string {
  return `${HEAD(req.npc)}\n${RULES}\n\n现在是第 ${req.day} 天夜里，请做夜间回顾：\n1. 读 profile.md、relationships.md、memories.md；\n2. 更新 profile.md 里“自我认知”一节（只改这一节，反映你经历这些事之后的变化）；\n3. 在 memories.md 的“私人笔记”一节里写 1-3 句今天的体会（不要改“引擎记录”一节）；\n4. 如关系看法有变，在 relationships.md 末尾“当前看法”一节后补一句备注（不要改基础设定里的数值）。\n\n今天发生的事(JSON)：\n${JSON.stringify(req.dayEvents)}\n\n只读视图(JSON)：\n${JSON.stringify(req.view)}\n\n输出格式：{"notes":"<今天的回顾，≤60 字>","selfImage":"<更新后的自我认知，≤80 字>"}`;
}
function buildSpeakPrompt(req: SpeakRequest): string {
  return `${HEAD(req.npc)}\n${RULES}\n\n本次不要读写任何文件。刚刚发生（结果已由引擎决定，不要改）：${req.event.text}\n用你的口吻说一句台词（≤30 字，符合你的性格）。\n输出格式：{"say":"<台词>"}`;
}
