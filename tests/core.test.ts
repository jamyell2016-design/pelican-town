import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evalCond } from "../src/core/conditions.ts";
import { applyEffects } from "../src/core/effects.ts";
import { Registry } from "../src/core/registry.ts";
import { nextRandom, seedState } from "../src/core/rng.ts";
import { render } from "../src/core/text.ts";
import { scoreUtility } from "../src/core/utility.ts";
import { relGet } from "../src/core/world.ts";
import { makeSim } from "./helpers.ts";

describe("条件 DSL", () => {
  it("rel / tag / all / any / not / weekday 组合求值", async () => {
    const sim = await makeSim();
    const ctx = { sim, b: { actor: "marnie", target: "shane", self: "marnie" } };
    assert.equal(evalCond({ rel: { dim: "affinity", gte: 70 } }, ctx), true);
    assert.equal(evalCond({ tag: { who: "$target", has: "drinker" } }, ctx), true);
    assert.equal(evalCond({ all: [{ tag: { who: "$actor", has: "carer" } }, { not: { tag: { who: "$actor", has: "drinker" } } }] }, ctx), true);
    assert.equal(evalCond({ any: [{ tag: { has: "mayor" } }, { label: { has: "家人" } }] }, ctx), true);
    assert.equal(evalCond({ weekday: ["周一"] }, ctx), true);
    assert.equal(evalCond([{ weekday: ["周二"] }], ctx), false);
  });

  it("未知算子直接报错，而不是静默通过", async () => {
    const sim = await makeSim();
    assert.throws(() => evalCond({ nope: 1 }, { sim, b: {} }), /未知的条件算子/);
  });
});

describe("效果与关系图", () => {
  it("rel 受每日上限约束，家人标签有好感下限", async () => {
    const sim = await makeSim();
    const ctx = { sim, b: { actor: "marnie", target: "shane" } };
    applyEffects([{ rel: { affinity: -100 } }], ctx);
    const after = relGet(sim, "marnie", "shane", "affinity");
    assert.equal(after, 80 - 6, "每日上限 6");
    sim.world.rel["marnie>shane"]!.dims.affinity = 31;
    sim.world.rel["marnie>shane"]!.today = {};
    applyEffects([{ rel: { affinity: -6 } }], ctx);
    assert.equal(relGet(sim, "marnie", "shane", "affinity"), 31 - 1, "家人好感不低于 30");
  });

  it("模板渲染角色名、地点与变量", async () => {
    const sim = await makeSim();
    const text = render("{a}在{loc}对{b}说{fact}", { sim, b: { a: "gus", b: "shane" }, location: "saloon", vars: { fact: "你好" } });
    assert.equal(text, "格斯在星之果实酒馆对谢恩说你好");
  });

  it("效用：rel 与 trait 项线性叠加，when 项条件加分", async () => {
    const sim = await makeSim();
    const ctx = { sim, b: { actor: "marnie", target: "shane", self: "marnie" } };
    const u = scoreUtility({ base: 1, terms: [{ rel: "affinity", w: 0.01 }, { when: { tag: { who: "$target", has: "drinker" } }, add: 2 }] }, ctx);
    assert.equal(Math.round(u * 100) / 100, 1 + 0.8 + 2);
  });
});

describe("基础设施", () => {
  it("随机数可复现", () => {
    const a = nextRandom(seedState(7));
    const b = nextRandom(seedState(7));
    assert.deepEqual(a, b);
  });

  it("registerUnique 拒绝重复注册", () => {
    const r = new Registry<number>("测试");
    r.registerUnique("x", 1, "p1");
    assert.throws(() => r.registerUnique("x", 2, "p2"), /已由 p1 注册/);
  });
});
