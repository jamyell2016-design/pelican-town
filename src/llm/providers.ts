/** 内置 provider。新的 provider 用插件注册：`api.reg.providers.register("my-llm", (sim) => ({ ... }))`。 */
import type { Registries } from "../core/plugin.ts";
import type { LlmProvider, LlmRequest } from "./router.ts";

interface OpenAiOptions {
  id: string;
  tier: "cloud" | "local";
  baseUrl: string;
  apiKey?: string;
  model: string;
  requireKey: boolean;
}

/** OpenAI 兼容的 /chat/completions。DeepSeek、通义、Moonshot、OpenRouter、Ollama、vLLM 等都能用。密钥只从环境变量读。 */
export function openAiCompatible(o: OpenAiOptions): LlmProvider {
  return {
    id: o.id,
    tier: o.tier,
    available: () => !o.requireKey || !!o.apiKey,
    async complete(req: LlmRequest): Promise<string> {
      const res = await fetch(`${o.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(o.apiKey ? { authorization: `Bearer ${o.apiKey}` } : {}) },
        body: JSON.stringify({
          model: o.model,
          temperature: req.temperature ?? 0.7,
          max_tokens: req.maxTokens ?? 600,
          messages: [
            { role: "system", content: req.system },
            { role: "user", content: req.prompt },
          ],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return body.choices?.[0]?.message?.content ?? "";
    },
  };
}

/**
 * 离线 mock：从提示词里的 `<<<CONTRACT … CONTRACT>>>` 读出节拍契约，选最后一个选项，用角色口头禅拼台词。
 * 用来在没有网络时走通"LLM 即兴 → 校验 → 回流"整条链路。
 */
export function mockProvider(): LlmProvider {
  return {
    id: "mock",
    tier: "mock",
    available: () => true,
    async complete(req: LlmRequest): Promise<string> {
      const m = req.prompt.match(/<<<CONTRACT\s*([\s\S]*?)\s*CONTRACT>>>/);
      if (!m) return "{}";
      const c = JSON.parse(m[1]!) as {
        mustHappen: string;
        options?: { id: string }[];
        participants: { id: string; name: string; catchphrases: string[] }[];
        draft?: { title: string; beats: string[] };
      };
      if (req.purpose === "emergent") {
        return JSON.stringify({ title: `${c.draft?.title ?? "新的故事"}（mock）`, beats: c.draft?.beats ?? [] });
      }
      const lines = c.participants.map((p) => ({ speaker: p.id, text: `「${p.catchphrases[0] ?? "……"}」` }));
      return JSON.stringify({ choice: c.options?.at(-1)?.id, lines });
    },
  };
}

export function registerBuiltinProviders(reg: Registries): void {
  const env = process.env;
  reg.providers.register("openai", () =>
    openAiCompatible({
      id: "openai",
      tier: "cloud",
      baseUrl: env.PELICAN_LLM_BASE_URL ?? "https://api.openai.com/v1",
      apiKey: env.PELICAN_LLM_API_KEY,
      model: env.PELICAN_LLM_MODEL ?? "gpt-4o-mini",
      requireKey: true,
    }), "core");
  reg.providers.register("ollama", () =>
    openAiCompatible({
      id: "ollama",
      tier: "local",
      baseUrl: env.PELICAN_OLLAMA_URL ?? "http://localhost:11434/v1",
      model: env.PELICAN_OLLAMA_MODEL ?? "qwen2.5:7b",
      requireKey: false,
    }), "core");
  reg.providers.register("mock", () => mockProvider(), "core");
}
