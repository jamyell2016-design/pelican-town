/**
 * 示例 LLM provider 插件：注册 "deepseek"（OpenAI 兼容接口，国内可直连）。
 *   DEEPSEEK_API_KEY=… npx tsx src/cli.ts sim --plugin plugins/deepseek-provider.ts --provider deepseek,template
 * 其他服务照抄：换 baseUrl / model / 环境变量名即可。
 */
import type { Plugin } from "../src/index.ts";
import { openAiCompatible } from "../src/llm/providers.ts";

const plugin: Plugin = {
  name: "deepseek-provider",
  setup({ reg, source }) {
    reg.providers.registerUnique("deepseek", () =>
      openAiCompatible({
        id: "deepseek",
        tier: "cloud",
        baseUrl: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com/v1",
        apiKey: process.env.DEEPSEEK_API_KEY,
        model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
        requireKey: true,
      }), source);
  },
};

export default plugin;
