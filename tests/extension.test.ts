import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { Plugin } from "../src/core/plugin.ts";
import { Simulation } from "../src/simulation.ts";
import { DEFAULT_PACK, EMILY_PACK, makeSim, RAINY_PACK, ROOT, tmpPack } from "./helpers.ts";

describe("内容包扩展（不改代码）", () => {
  it("新角色包：新增角色、地点、补丁关系、覆盖事实，并参与剧情", async () => {
    const sim = await makeSim({ packs: [DEFAULT_PACK, EMILY_PACK], seed: 3 });
    assert.ok(sim.world.chars.emily);
    assert.ok(sim.world.rel["clint>emily"]!.labels.includes("暗恋"), "补丁边生效");
    assert.match(sim.reg.facts.require("clint_crush").text, /艾米丽/, "同 id 事实被覆盖");
    assert.equal(sim.reg.facts.sourceOf("clint_crush"), "newcomer-emily");
    await sim.runDays(28);
    assert.ok(sim.world.chronicle.some((e) => e.people.includes("emily")), "艾米丽出现在编年史里");
    const castsClint = sim.world.arcs.done.concat().some((d) => d.defId === "shy_crush" && d.bindings.admirer === "clint");
    assert.ok(castsClint || sim.world.arcs.active.some((a) => a.defId === "shy_crush"), "新剧情弧按条件选中了克林特");
  });

  it("disabled: true 可以删掉前一个包里的内容", async () => {
    const pack = tmpPack({ "pack.yaml": "id: nogossip\nrequires: [base]\n", "actions/x.yaml": "id: gossip\ndisabled: true\n" });
    const sim = await makeSim({ packs: [DEFAULT_PACK, pack] });
    assert.equal(sim.reg.actions.has("gossip"), false);
  });

  it("requires 未满足时拒绝加载", async () => {
    await assert.rejects(Simulation.create({ packs: [EMILY_PACK] }), /需要先加载 base/);
  });

  it("校验能指出坏引用", async () => {
    const pack = tmpPack({
      "pack.yaml": "id: broken\n",
      "locations.yaml": "locations: [{ id: x, name: X }]\n",
      "characters/a.yaml": "id: a\nname: A\nhome: nowhere\nschedule: { default: { morning: x } }\nrelationships: { ghost: { affinity: 1 } }\n",
      "actions/a.yaml": "id: a\nname: A\nrequires: { magic: 1 }\nutility: { base: 1 }\noutcomes: [{ id: o, text: [x], effects: [{ teleport: {} }] }]\n",
    });
    await assert.rejects(Simulation.create({ packs: [pack] }), (e: Error) => {
      for (const s of ['未知的地点 "nowhere"', '未知的角色 "ghost"', '未知的条件算子 "magic"', '未知的效果算子 "teleport"']) assert.ok(e.message.includes(s), s);
      return true;
    });
  });
});

describe("代码插件", () => {
  it("天气包：插件注册条件算子与系统，数据里的雨天故事片能用", async () => {
    const sim = await makeSim({ packs: [DEFAULT_PACK, RAINY_PACK], seed: 4 });
    assert.ok(sim.reg.conditions.has("weather"));
    assert.equal(sim.reg.systems.sourceOf("weather"), "rainy-days:weather");
    await sim.runDays(28);
    const headers = sim.world.chronicle.filter((e) => e.kind === "day");
    assert.ok(headers.some((h) => h.text.includes("雨")) && headers.some((h) => h.text.includes("晴")));
  });

  it("内联插件：自定义效果、系统、渲染器、事件订阅", async () => {
    const seen: string[] = [];
    const plugin: Plugin = {
      name: "inline",
      setup({ reg, bus }) {
        reg.effects.register("shout", (arg, ctx) => void (ctx.sim.world.flags.shouted = String(arg)));
        reg.systems.register("counter", { id: "counter", order: 99, onDayEnd: (sim) => void (sim.world.flags.days = Number(sim.world.flags.days ?? 0) + 1) });
        reg.renderers.register("count", { id: "count", render: (_sim, entries) => `${entries.length}` });
        bus.on("arc:started", ({ def }) => void seen.push(def.id));
      },
    };
    const sim = await makeSim({ plugins: [plugin], seed: 2 });
    await sim.runDays(7);
    assert.equal(sim.world.flags.days, 7);
    assert.match(sim.render("count"), /^\d+$/);
    assert.ok(seen.length > 0);
  });
});

describe("命令行", () => {
  it("pelican sim 能离线跑完并打印编年史", () => {
    const r = spawnSync(process.execPath, ["--import", "tsx", join(ROOT, "src/cli.ts"), "sim", "--days", "3", "--seed", "2"], { encoding: "utf8", cwd: ROOT });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /春 · 第1天/);
    assert.match(r.stdout, /小结/);
  });

  it("pelican validate 叠加示例包", () => {
    const r = spawnSync(process.execPath, ["--import", "tsx", join(ROOT, "src/cli.ts"), "validate", "--pack", EMILY_PACK, "--pack", RAINY_PACK], { encoding: "utf8", cwd: ROOT });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /base \+ newcomer-emily \+ rainy-days/);
  });
});
