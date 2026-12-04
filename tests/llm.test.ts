import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Plugin } from "../src/core/plugin.ts";
import type { LlmProvider } from "../src/llm/router.ts";
import { LlmRouter } from "../src/llm/router.ts";
import { makeSim, TINY, tmpPack } from "./helpers.ts";

function providerPlugin(id: string, complete: LlmProvider["complete"]): Plugin {
  return { name: id, setup: ({ reg }) => reg.providers.register(id, () => ({ id, tier: "cloud", available: () => true, complete }), id) };
}

describe("LLM 网关与人格 Agent", () => {
  it("离线默认不调用任何 provider", async () => {
    const sim = await makeSim();
    await sim.runDays(5);
    assert.equal(sim.llm.calls.length, 0);
  });

  it("mock provider：选择来自契约内的选项，台词来自 LLM", async () => {
    const sim = await makeSim({ packs: [tmpPack(TINY)], providers: ["mock"] });
    await sim.runDays(3);
    const done = sim.world.arcs.done.find((d) => d.defId === "two_step")!;
    assert.equal(done.choices[0]!.choice, "no", "mock 总选最后一个选项");
    assert.ok(sim.llm.calls.some((c) => c.provider === "mock" && c.status === "ok"));
    assert.ok(sim.world.chronicle.some((e) => e.kind === "line" && e.speaker === "a"), "参与者都说了话");
  });

  it("越界输出（契约外说话人/选项）被拒绝，回退模板", async () => {
    const bad = providerPlugin("bad", async () => JSON.stringify({ choice: "explode", lines: [{ speaker: "stranger", text: "我是谁" }] }));
    const sim = await makeSim({ packs: [tmpPack(TINY)], plugins: [bad], providers: ["bad"] });
    await sim.runDays(3);
    assert.ok(sim.llm.calls.every((c) => c.status === "invalid"));
    assert.ok(!sim.world.chronicle.some((e) => e.text.includes("我是谁")));
    assert.ok(sim.world.arcs.done.some((d) => d.defId === "two_step"), "剧情照常推进");
  });

  it("provider 出错时依次尝试下一个", async () => {
    const boom = providerPlugin("boom", async () => { throw new Error("网络断了"); });
    const sim = await makeSim({ packs: [tmpPack(TINY)], plugins: [boom], providers: ["boom", "mock"] });
    await sim.runDays(2);
    const statuses = sim.llm.calls.map((c) => `${c.provider}:${c.status}`);
    assert.ok(statuses.includes("boom:error") && statuses.includes("mock:ok"), statuses.join(","));
  });

  it("每日预算用完后直接走模板；相同请求命中缓存", async () => {
    let n = 0;
    const p: LlmProvider = { id: "p", tier: "local", available: () => true, complete: async () => (n++, '{"ok":true}') };
    const router = new LlmRouter([p], { dailyBudget: 1, timeoutMs: 1000 });
    router.newDay(1);
    const req = { purpose: "t", system: "s", prompt: "a" };
    assert.ok(await router.json(req, () => null));
    assert.ok(await router.json(req, () => null), "缓存命中");
    assert.equal(await router.json({ ...req, prompt: "b" }, () => null), null, "超预算");
    assert.equal(n, 1);
  });
});
