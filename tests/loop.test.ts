import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Simulation } from "../src/simulation.ts";
import { makeSim } from "./helpers.ts";

describe("主循环", () => {
  it("相同种子结果完全相同，不同种子不同", async () => {
    const run = async (seed: number) => {
      const sim = await makeSim({ seed });
      await sim.runDays(14);
      return sim.render("text");
    };
    assert.equal(await run(5), await run(5));
    assert.notEqual(await run(5), await run(6));
  });

  it("存档后继续跑，与一口气跑完的结果相同", async () => {
    const full = await makeSim({ seed: 9 });
    await full.runDays(10);
    const half = await makeSim({ seed: 9 });
    await half.runDays(4);
    const saved = JSON.parse(JSON.stringify(half.snapshot()));
    const resumed = await Simulation.create({ state: saved });
    await resumed.runDays(6);
    assert.deepEqual(resumed.world.chronicle, full.world.chronicle);
    assert.deepEqual(resumed.world.rel, full.world.rel);
  });

  it("事件总线按 day:start → slot:start×4 → day:end 的顺序触发", async () => {
    const sim = await makeSim();
    const seen: string[] = [];
    sim.bus.on("day:start", () => void seen.push("day"));
    sim.bus.on("slot:start", ({ slot }) => void seen.push(`s${slot}`));
    sim.bus.on("day:end", () => void seen.push("end"));
    await sim.runDays(1);
    assert.deepEqual(seen, ["day", "s0", "s1", "s2", "s3", "end"]);
  });

  it("日程把人放到对的地方，社交产生记忆、关系变化与编年史", async () => {
    const sim = await makeSim({ seed: 2 });
    const where: Record<string, string> = {};
    sim.bus.on("slot:end", ({ slot }) => {
      if (slot === 2) where.shane = sim.world.chars.shane!.location;
    });
    let actions = 0;
    sim.bus.on("action:performed", () => void actions++);
    await sim.runDays(7);
    assert.equal(where.shane, "saloon", "谢恩傍晚在酒馆");
    assert.ok(actions > 20, `一周应有不少社交行动，实际 ${actions}`);
    assert.ok(Object.values(sim.world.chars).every((c) => c.memories.length > 0), "每个人都有记忆");
    const moved = Object.values(sim.world.rel).some((e) => Object.entries(e.dims).some(([d, v]) => Math.abs(v - (e.baseline[d] ?? 0)) >= 1));
    assert.ok(moved, "关系有变化");
    assert.ok(sim.render("text").includes("──── 小结 ────"));
  });

  it("一整季跑下来：有完成的剧情弧，关系值不越界", async () => {
    const sim = await makeSim({ seed: 3 });
    await sim.runDays(28);
    assert.ok(sim.world.arcs.done.length >= 3, `一季至少 3 段完成的剧情，实际 ${sim.world.arcs.done.length}`);
    for (const e of Object.values(sim.world.rel)) {
      for (const d of sim.config.relationship.dims) {
        const v = e.dims[d.id]!;
        assert.ok(v >= d.min && v <= d.max, `${d.id}=${v} 越界`);
      }
    }
  });
});
