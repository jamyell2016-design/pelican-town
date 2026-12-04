/** LLM 网关：按配置顺序尝试 provider（云端 → 本地 → …），带每日预算、超时、缓存；全部失败返回 null，由调用方走模板。 */

export type ProviderTier = "cloud" | "local" | "mock";

export interface LlmRequest {
  purpose: string;
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LlmProvider {
  id: string;
  tier: ProviderTier;
  /** 例如缺少 API Key 时返回 false，路由会跳过它。 */
  available(): boolean;
  complete(req: LlmRequest): Promise<string>;
}

export interface LlmCallLog {
  day: number;
  purpose: string;
  provider: string;
  status: "ok" | "error" | "timeout" | "invalid" | "budget" | "cached";
  ms: number;
  error?: string;
}

export interface RouterOptions {
  dailyBudget: number;
  timeoutMs: number;
}

export class LlmRouter {
  readonly calls: LlmCallLog[] = [];
  private cache = new Map<string, unknown>();
  private usedToday = 0;
  private day = 0;

  constructor(readonly providers: LlmProvider[], private opts: RouterOptions) {}

  get enabled(): boolean {
    return this.providers.some((p) => p.available());
  }

  newDay(day: number): void {
    this.day = day;
    this.usedToday = 0;
  }

  /** 请求一段 JSON。`validate` 返回错误信息则视为失败并换下一个 provider。 */
  async json<T>(req: LlmRequest, validate: (v: unknown) => string | null): Promise<{ data: T; provider: string } | null> {
    const key = `${req.system}\n---\n${req.prompt}`;
    if (this.cache.has(key)) {
      this.log(req, "cache", "cached", 0);
      return { data: this.cache.get(key) as T, provider: "cache" };
    }
    for (const p of this.providers) {
      if (!p.available()) continue;
      if (this.usedToday >= this.opts.dailyBudget) {
        this.log(req, p.id, "budget", 0);
        return null;
      }
      this.usedToday++;
      const t0 = Date.now();
      try {
        const text = await withTimeout(p.complete(req), this.opts.timeoutMs);
        const data = extractJson(text);
        const err = data === undefined ? "没有找到 JSON" : validate(data);
        if (err) {
          this.log(req, p.id, "invalid", Date.now() - t0, err);
          continue;
        }
        this.cache.set(key, data);
        this.log(req, p.id, "ok", Date.now() - t0);
        return { data: data as T, provider: p.id };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        this.log(req, p.id, msg === "timeout" ? "timeout" : "error", Date.now() - t0, msg);
      }
    }
    return null;
  }

  stats(): Record<string, number> {
    const by: Record<string, number> = {};
    for (const c of this.calls) by[`${c.provider}:${c.status}`] = (by[`${c.provider}:${c.status}`] ?? 0) + 1;
    return by;
  }

  private log(req: LlmRequest, provider: string, status: LlmCallLog["status"], ms: number, error?: string): void {
    this.calls.push({ day: this.day, purpose: req.purpose, provider, status, ms, error });
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1]! : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return undefined;
  }
}
