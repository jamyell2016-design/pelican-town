import assert from "node:assert/strict";
import { test, describe } from "node:test";
import { newWorld } from "../src/engine.ts";
import { tickOf } from "../src/catalog.ts";
import { InMemoryStore } from "../src/npc/memory.ts";
import { RuleMind, WeightedMind, weightedPick } from "../src/npc/mind.ts";
import { dailyIntents, candidatesFor, isAllDayWorkplace, pickPrivateScene } from "../src/npc/social.ts";
import { buildView, inner, newCtx } from "../src/npc/state.ts";
import type { DecideRequest, DecideResponse, NpcMind } from "../src/npc/types.ts";

function ctx(mind: NpcMind = new RuleMind()) {
  const { state } = newWorld();
  return newCtx({ seed: 14, state, mind, memory: new InMemoryStore() });
}

describe("规则权重抽样（不是 argmax）", () => {
  test("weightedPick：同样的权重和 roll 得到同样的项，且不是总选权重最大的", () => {
    const items = [
      { id: "low", weight: 1 },
      { id: "high", weight: 99 },
    ];
    assert.equal(weightedPick(items, 0).id, "low"); // roll=0 落在第一段
    assert.equal(weightedPick(items, 0.5).id, "high");
    assert.equal(weightedPick(items, 0).id, weightedPick(items, 0).id);
    const mind = new RuleMind();
    const c = ctx(mind);
    const req = {
      trigger: "daily_intent" as const,
      npc: "marnie" as const,
      question: "今天怎么过？",
      roll: 0,
      view: buildView(c, "marnie"),
      options: [
        { id: "keep_to_self", label: "一个人待着", weight: 1 },
        { id: "routine", label: "照常", weight: 99 },
      ],
    };
    return mind.decide(req).then((res) => {
      assert.equal(res.source, "rule");
      assert.equal(res.choice, "keep_to_self");
      assert.ok(res.probabilities);
      assert.ok(Math.abs((res.probabilities!.routine ?? 0) - 0.99) < 1e-12);
    });
  });

  test("WeightedMind 决策走规则抽样，不依赖 Jev", async () => {
    const mind = new WeightedMind();
    const c = ctx(mind);
    const res = await mind.decide({
      trigger: "daily_intent",
      npc: "gus",
      question: "今天怎么过？",
      roll: 0.2,
      view: buildView(c, "gus"),
      options: [
        { id: "routine", label: "照常", weight: 3 },
        { id: "keep_bar_lively", label: "热闹", weight: 1 },
      ],
    });
    assert.equal(mind.name, "WeightedMind");
    assert.equal(res.source, "rule");
    assert.ok(["routine", "keep_bar_lively"].includes(res.choice));
    assert.ok(res.probabilities);
  });
});

describe("每日意图：先清掉昨天的 intent 再 buildView", () => {
  test("昨天的 keep_to_self 不会出现在今天决策视图的「今天的意图」里", async () => {
    const views: DecideRequest["view"][] = [];
    class Recorder extends RuleMind {
      override decide(req: DecideRequest): Promise<DecideResponse> {
        views.push(req.view);
        return super.decide(req);
      }
    }
    const mind = new Recorder();
    const c = ctx(mind);
    inner(c, "marnie").intent = { day: 1, id: "keep_to_self", reason: "yesterday" };
    assert.equal(buildView(c, "marnie").facts.myIntentToday, "keep_to_self");
    await dailyIntents(c);
    const mv = views.find((v) => v.npc === "marnie");
    assert.ok(mv);
    assert.equal(mv!.facts.myIntentToday, null);
    const logged = c.social.intentLog.find((x) => x.npc === "marnie");
    assert.ok(logged);
    assert.ok(logged!.weights);
    assert.ok(logged!.probabilities);
    assert.ok((logged!.weights!.routine ?? 0) > 0);
    assert.equal(inner(c, "marnie").intent?.day, c.state.day);
  });
});

describe("propose_meeting 尊重今日意图", () => {
  test("keep_to_self 时不把约见列入合法行动；meet_lewis 时权重提高", () => {
    const base = ctx();
    inner(base, "marnie").desire = 0.3;
    inner(base, "marnie").intent = { day: 1, id: "routine", reason: "t" };
    const wRoutine = candidatesFor(base, "marnie").find((x) => x.id === "propose_meeting")?.weight;

    const stay = ctx();
    inner(stay, "marnie").desire = 0.3;
    inner(stay, "marnie").intent = { day: 1, id: "keep_to_self", reason: "t" };
    assert.equal(candidatesFor(stay, "marnie").some((x) => x.id === "propose_meeting"), false);

    const meet = ctx();
    inner(meet, "marnie").desire = 0.3;
    inner(meet, "marnie").intent = { day: 1, id: "meet_lewis", reason: "t" };
    const wMeet = candidatesFor(meet, "marnie").find((x) => x.id === "propose_meeting")?.weight;
    assert.ok(wRoutine !== undefined && wRoutine > 0);
    assert.ok(wMeet !== undefined);
    assert.ok(Math.abs(wMeet! / wRoutine! - 2.5) < 1e-9, `boost ${wMeet} vs ${wRoutine}`);
  });
});

describe("私下见面地点避开旁人全天工位", () => {
  test("铁匠铺是克林特的全天工位，酒馆是格斯的", () => {
    assert.equal(isAllDayWorkplace("forge"), true);
    assert.equal(isAllDayWorkplace("saloon"), true);
    assert.equal(isAllDayWorkplace("ranch"), false);
    assert.equal(isAllDayWorkplace("farm"), false);
    assert.equal(isAllDayWorkplace("square"), false);
    assert.equal(isAllDayWorkplace("store"), false);
  });

  test("pickPrivateScene 在多次抽样中不选铁匠铺或酒馆", () => {
    const c = ctx();
    const seen = new Set<string>();
    for (const day of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const period of ["morning", "afternoon", "evening"] as const) {
        const s = pickPrivateScene(c, tickOf(day, period));
        seen.add(s);
        assert.notEqual(s, "forge", `day ${day} ${period} picked forge`);
        assert.notEqual(s, "saloon", `day ${day} ${period} picked saloon`);
      }
    }
    assert.ok(seen.size >= 1);
  });
});
