import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { castRoles, endArc, startArc } from "../src/systems/director.ts";
import { pairHeat, promote } from "../src/systems/emergent.ts";
import { makeSim, TINY, tmpPack } from "./helpers.ts";

describe("故事导演", () => {
  it("按条件选角：戒酒弧的主角必须带 drinker 标签，照顾者对他好感 ≥ 40", async () => {
    const sim = await makeSim();
    const casts = castRoles(sim, sim.reg.arcs.require("dry_out"));
    assert.ok(casts.length > 0);
    for (const b of casts) {
      assert.equal(b.drinker, "shane");
      assert.ok(["marnie", "gus"].includes(b.carer!));
    }
  });

  it("护栏：带 romance 标签的弧不会给家人选角", async () => {
    const sim = await makeSim();
    const def = { ...sim.reg.arcs.require("secret_meeting"), roles: { a: { fixed: "marnie" }, b: { fixed: "shane" } } };
    assert.equal(castRoles(sim, def).length, 0);
  });

  it("节拍按顺序推进，小选择决定 skipUnless 分支和结局", async () => {
    const endings = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const sim = await makeSim({ packs: [tmpPack(TINY)], seed });
      await sim.runDays(4);
      const done = sim.world.arcs.done.find((d) => d.defId === "two_step");
      assert.ok(done, `种子 ${seed}：两步走应已完成`);
      const chose = done.choices[0]!.choice;
      assert.equal(done.ending, chose === "yes" ? "good" : "bad");
      assert.equal(done.choices.length, 1, "第二拍没有选择");
      const beats = sim.world.chronicle.filter((e) => e.kind === "beat" && e.arc === done.uid).length;
      assert.equal(beats, chose === "yes" ? 2 : 1, "拒绝时第二拍被跳过");
      endings.add(done.ending);
    }
    assert.deepEqual([...endings].sort(), ["bad", "good"], "不同种子走向不同结局");
  });

  it("基础包里同一条剧情弧在不同种子下出现不止一种结局", async () => {
    const endings = new Map<string, Set<string>>();
    for (let seed = 1; seed <= 12; seed++) {
      const sim = await makeSim({ seed });
      await sim.runDays(28);
      for (const d of sim.world.arcs.done) {
        if (!endings.has(d.defId)) endings.set(d.defId, new Set());
        endings.get(d.defId)!.add(d.ending);
      }
    }
    for (const id of ["dry_out", "secret_meeting", "exhibit"]) {
      assert.ok((endings.get(id)?.size ?? 0) >= 2, `${id} 的结局：${[...(endings.get(id) ?? [])]}`);
    }
  });

  it("剧情弧可以被强制结束（超时不了了之）", async () => {
    const sim = await makeSim();
    const def = sim.reg.arcs.require("dry_out");
    const inst = await startArc(sim, def, castRoles(sim, def)[0]!);
    await endArc(sim, inst, def, { id: "fizzle", title: "不了了之", text: ["算了。"] });
    assert.equal(sim.world.arcs.active.length, 0);
    assert.equal(sim.world.arcs.done[0]!.ending, "fizzle");
  });
});

describe("涌现晋升", () => {
  it("热度高的自发事件被晋升为新剧情弧并立即开启", async () => {
    const sim = await makeSim({ packs: [tmpPack({ ...TINY, "arcs/two_step.yaml": "id: two_step\ndisabled: true\n", "emergent/p.yaml": `
id: bond
matchTags: [warm]
arc:
  title: "{a}和{b}的新故事"
  kind: arc
  tags: [emergent]
  beats:
    - { id: x, title: 再会, participants: [$a, $b], location: $a, mustHappen: "{a}想起：{incident}", text: ["{a}和{b}又见面了。"] }
  endings:
    - { id: end, title: 完, text: ["完。"] }
` })], config: { emergent: { threshold: 1, windowDays: 5, maxPerSeason: 1, pairCooldownDays: 30 } } });
    await sim.runDays(3);
    assert.equal(sim.world.arcs.emergentLibrary.length, 1, "每季上限 1");
    const def = sim.world.arcs.emergentLibrary[0]!;
    assert.match(def.title, /^阿(甲|乙)和阿(甲|乙)的新故事$/);
    assert.match(def.beats[0]!.mustHappen, /聊天/);
    assert.ok(sim.world.chronicle.some((e) => e.kind === "emergent"));
    assert.ok(sim.world.arcs.done.some((d) => d.emergent) || sim.world.arcs.active.some((a) => a.defId === def.id));
  });

  it("重复的同类事件新颖度递减", async () => {
    const sim = await makeSim();
    const inc = (n: number) => ({ id: `i${n}`, day: 1, slot: 0, actor: "gus", target: "shane", action: "chat", outcome: "ok", importance: 6, valence: 0.5, tags: ["warm"], text: "x" });
    sim.world.incidents = [inc(1)];
    const one = pairHeat(sim).get("gus|shane")!.score;
    sim.world.incidents = [inc(1), inc(2)];
    const two = pairHeat(sim).get("gus|shane")!.score;
    assert.ok(two < one * 2 && two > one);
    assert.ok(await promote(sim, sim.reg.emergent.require("bond"), inc(1), two));
  });

  it("同一季里，同一对人不会被同一个模板晋升两次", async () => {
    for (const seed of [3, 7, 11, 19]) {
      const sim = await makeSim({ seed });
      await sim.runDays(28);
      const seen = sim.world.arcs.emergentLibrary.map((d) => `${d.origin!.pattern}:${d.origin!.pair}`);
      assert.equal(new Set(seen).size, seen.length, `种子 ${seed}：${seen.join(", ")}`);
    }
  });
});
