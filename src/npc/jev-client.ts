/** Vercel AI Gateway Jev 决策客户端：POST /v1/decisions。
 * 密钥只读 process.env.AI_GATEWAY_API_KEY，永不打印、不写入日志。 */
import type { DecideOption } from "./types.ts";
import { weightsToProbabilities } from "./sample.ts";

export const JEV_MODEL = "typesafe-ai/jev";
export const JEV_URL = "https://ai-gateway.vercel.sh/v1/decisions";

export interface JevChoiceOption { value: string; description: string }
export type JevQuestion =
  | { type: "predicate"; name: string; instructions: string }
  | { type: "choice"; name: string; instructions: string; choices: JevChoiceOption[] }
  | { type: "score"; name: string; instructions: string; levels: { label: string }[] };

export type JevAnswer =
  | { type: "predicate"; name: string; probability: number }
  | { type: "choice"; name: string; choice: string; probabilities: Record<string, number> }
  | { type: "score"; name: string; score: number; probabilities: Record<string, number> };

export interface JevClient {
  decide(input: string, questions: JevQuestion[]): Promise<JevAnswer[]>;
}

export type JevFetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface HttpJevClientOptions {
  fetch?: JevFetcher;
  url?: string;
  timeoutMs?: number;
  /** 测试用；生产只读环境变量，不要把密钥写进仓库或日志 */
  apiKey?: string;
}

export function redactSecrets(s: string): string {
  return s
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/AI_GATEWAY_API_KEY\s*[=:]\s*\S+/gi, "AI_GATEWAY_API_KEY=[redacted]")
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, "sk-[redacted]");
}

export class HttpJevClient implements JevClient {
  private fetchFn: JevFetcher;
  private url: string;
  private timeoutMs: number;
  private apiKey?: string;

  constructor(opts: HttpJevClientOptions = {}) {
    this.fetchFn = opts.fetch ?? fetch;
    this.url = opts.url ?? JEV_URL;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
    this.apiKey = opts.apiKey;
  }

  async decide(input: string, questions: JevQuestion[]): Promise<JevAnswer[]> {
    const key = this.apiKey ?? process.env.AI_GATEWAY_API_KEY;
    if (!key) throw new Error("missing AI_GATEWAY_API_KEY");
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), this.timeoutMs);
    try {
      const res = await this.fetchFn(this.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: JEV_MODEL, input, questions }),
        signal: ac.signal,
      });
      if (!res.ok) {
        const body = redactSecrets(await res.text()).slice(0, 240);
        throw new Error(`Jev HTTP ${res.status}${body ? ": " + body : ""}`);
      }
      const data = await res.json() as { answers?: unknown };
      const answers = parseAnswers(data.answers);
      if (!answers) throw new Error("Jev 响应缺少有效 answers");
      return answers;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") throw new Error("Jev timeout");
      throw new Error(redactSecrets(e instanceof Error ? e.message : String(e)));
    } finally {
      clearTimeout(timer);
    }
  }
}

export class MockJevClient implements JevClient {
  constructor(private impl: (input: string, questions: JevQuestion[]) => JevAnswer[] | Promise<JevAnswer[]>) {}
  decide(input: string, questions: JevQuestion[]): Promise<JevAnswer[]> {
    return Promise.resolve(this.impl(input, questions));
  }
}


/** HTTP /v1/decisions 的 choice/score 概率是 [{ value, probability }]；文档/SDK 示例有时是 Record。两种都接受。 */
function asProbMap(raw: unknown): Record<string, number> | null {
  if (!raw) return null;
  if (Array.isArray(raw)) {
    const out: Record<string, number> = {};
    for (const item of raw) {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const k = typeof o.value === "string" ? o.value : typeof o.name === "string" ? o.name : null;
      if (!k || typeof o.probability !== "number" || !Number.isFinite(o.probability)) return null;
      out[k] = o.probability;
    }
    return out;
  }
  if (typeof raw === "object") {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v !== "number" || !Number.isFinite(v)) return null;
      out[k] = v;
    }
    return out;
  }
  return null;
}

function parseAnswers(raw: unknown): JevAnswer[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: JevAnswer[] = [];
  for (const a of raw) {
    if (!a || typeof a !== "object") return null;
    const o = a as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name : "";
    if (o.type === "predicate") {
      if (typeof o.probability !== "number" || !Number.isFinite(o.probability)) return null;
      out.push({ type: "predicate", name, probability: o.probability });
    } else if (o.type === "choice") {
      const probabilities = asProbMap(o.probabilities);
      if (!probabilities) return null;
      out.push({ type: "choice", name, choice: String(o.choice ?? ""), probabilities });
    } else if (o.type === "score") {
      const probabilities = asProbMap(o.probabilities);
      if (!probabilities) return null;
      out.push({ type: "score", name, score: Number(o.score ?? 0), probabilities });
    } else return null;
  }
  return out;
}


export function uniqueOptions(options: DecideOption[]): DecideOption[] {
  const byId = new Map<string, DecideOption>();
  for (const o of options) {
    const prev = byId.get(o.id);
    if (!prev) byId.set(o.id, { ...o });
    else prev.weight += o.weight;
  }
  return [...byId.values()];
}

export function questionsForOptions(trigger: string, question: string, options: DecideOption[], includePriors = true): JevQuestion[] {
  options = uniqueOptions(options);
  const priors = weightsToProbabilities(options);
  const priorLine = includePriors
    ? "每个选项附有引擎权重和归一化先验（权重/权重之和）。请把先验当作基准，再根据输入里这个人自己的记忆和观察做调整：不要忽略权重，也不要在上下文明显相反时照抄先验。"
    : "只在下列选项中评估概率。";
  const desc = (o: { id: string; label: string; consequence?: string; weight: number }): string => {
    const base = `${o.label}${o.consequence ? "：" + o.consequence : ""}`;
    if (!includePriors) return base;
    return `${base}。引擎权重 ${(Math.round(o.weight * 1000) / 1000).toFixed(3)}，先验 ${(Math.round((priors[o.id] ?? 0) * 1000) / 1000).toFixed(3)}`;
  };
  if (options.length === 2) {
    const yes = options[0]!;
    const no = options[1]!;
    return [{
      type: "predicate",
      name: yes.id,
      instructions: `${question}\n若成立（同意/选择「${yes.label}」），probability 接近 1；若选择「${no.label}」，接近 0。概率是对结果的估计，不是自信程度。\n${priorLine}\n「${yes.id}」${desc(yes)}\n「${no.id}」${desc(no)}`,
    }];
  }
  return [{
    type: "choice",
    name: trigger,
    instructions: `${question}\n${priorLine}概率是对结果的估计，不是自信程度。同一请求里多个问题彼此独立。`,
    choices: options.map((o) => ({ value: o.id, description: desc(o) })),
  }];
}
