import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, describe } from "node:test";
import { fileURLToPath } from "node:url";
import { newWorld } from "../src/engine.ts";
import { changeQty } from "../src/ledger.ts";
import { InMemoryStore } from "../src/npc/memory.ts";
import { RuleMind } from "../src/npc/mind.ts";
import { companionship, cuesFor, emitObservation, registerSensitive } from "../src/npc/observe.ts";
import { dailyIntentOptions, requestSecrecy } from "../src/npc/social.ts";
import { witnessReaction } from "../src/npc/rumors.ts";
import { JevMind, buildJevInput } from "../src/npc/jev-mind.ts";
import { MockJevClient, questionsForOptions, type JevAnswer, type JevQuestion } from "../src/npc/jev-client.ts";
import { sampleFromProbabilities, samplePredicate, weightsToProbabilities } from "../src/npc/sample.ts";
import { buildView, inner, newCtx } from "../src/npc/state.ts";
import type { DecideRequest, NpcMind } from "../src/npc/types.ts";
import { runSimulation } from "../src/npc/sim.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function ctx(mind: NpcMind = new RuleMind()) {
  const { state } = newWorld();
  return newCtx({ seed: 7, state, mind, memory: new InMemoryStore() });
}

class ForcedMind extends RuleMind {
  constructor(private pick: Record<string, string>) { super(); }
  override decide(req: DecideRequest) {
    const id = this.pick[req.trigger] ?? this.pick["*"];
    if (id && req.options.some((o) => o.id === id)) {
      return Promise.resolve({ choice: id, reason: "forced", source: "rule" as const });
    }
    return super.decide(req);
  }
}

const AFFAIR_LEAK = /恋情|秘密约会|不愿公开的往来|已经知道|lewis_marnie|这段关系是秘密/;

describe("概率采样（纯函数）", () => {
  test("同一组概率 + 同一个 roll，结果相同", () => {
    const ids = ["keep_quiet", "spread", "confront"];
    const p = { keep_quiet: 0.7, spread: 0.2, confront: 0.1 };
    const a = sampleFromProbabilities(ids, p, 0.65);
    const b = sampleFromProbabilities(ids, p, 0.65);
    assert.equal(a, b);
    assert.equal(sampleFromProbabilities(ids, p, 0.0), "keep_quiet");
    assert.equal(sampleFromProbabilities(ids, p, 0.5), "keep_quiet");
    assert.equal(sampleFromProbabilities(ids, p, 0.8), "spread");
    assert.equal(sampleFromProbabilities(ids, p, 0.95), "confront");
    // 边界用可精确表示的权重，避免 0.1+0.2 浮点误差
    const exact = { a: 1, b: 1, c: 2 };
    assert.equal(sampleFromProbabilities(["a", "b", "c"], exact, 0.249), "a");
    assert.equal(sampleFromProbabilities(["a", "b", "c"], exact, 0.25), "b");
    assert.equal(sampleFromProbabilities(["a", "b", "c"], exact, 0.5), "c");
  });
  test("predicate 采样：roll < p 为真", () => {
    assert.equal(samplePredicate(0.4, 0.39), true);
    assert.equal(samplePredicate(0.4, 0.4), false);
  });
  test("权重归一化后与加权抽样顺序一致", () => {
    const options = [{ id: "accept", weight: 0.3 }, { id: "refuse", weight: 0.7 }];
    const p = weightsToProbabilities(options);
    assert.ok(Math.abs(p.accept! + p.refuse! - 1) < 1e-12);
    assert.equal(sampleFromProbabilities(["accept", "refuse"], p, 0.29), "accept");
    assert.equal(sampleFromProbabilities(["accept", "refuse"], p, 0.3), "refuse");
  });
});

describe("通用观察规则", () => {
  test("观察生成器源码不针对刘易斯/玛妮写剧本", () => {
    const src = fs.readFileSync(path.join(ROOT, "src/npc/observe.ts"), "utf8");
    assert.equal(/\blewis\b/i.test(src), false);
    assert.equal(/\bmarnie\b/i.test(src), false);
  });
  test("关系类型决定是否常一起出现，而不是角色 id", () => {
    assert.equal(companionship("不愿公开的往来", "不愿公开的往来", "不想让镇上知道"), "unusual");
    assert.equal(companionship("姑母兼房东", "侄子兼租客", ""), "frequent");
    assert.equal(companionship("镇上的熟面孔", "镇上的熟面孔", ""), "acquaintance");
  });
  test("公开场合、想避开别人、平时少凑在一起 → 压低声音/坐得偏等观察；牧场上的亲人碰面则平常", () => {
    const c = ctx();
    const privateMeet = cuesFor(c, { actors: ["lewis", "marnie"], scene: "saloon", intendedPrivate: true, sourceKind: "private_meeting" }, "gus");
    assert.ok(privateMeet.includes("unusual_pair"), String(privateMeet));
    assert.ok(privateMeet.includes("sat_aside") || privateMeet.includes("lowered_voices") || privateMeet.includes("looked_uneasy"), String(privateMeet));
    assert.ok(!privateMeet.includes("ordinary_together"));
    const ranchFamily = cuesFor(c, { actors: ["shane", "marnie"], scene: "ranch", intendedPrivate: false, sourceKind: "private_meeting" }, "gus");
    assert.deepEqual(ranchFamily, ["ordinary_together"]);
    const sale = cuesFor(c, { actors: ["leah", "pierre"], scene: "store", intendedPrivate: false, sourceKind: "sale_refused" }, "penny");
    assert.ok(sale.includes("goods_pushed_back"));
    assert.ok(!sale.includes("unusual_pair"));
  });
});

describe("独立上下文：撞见与保密", () => {
  test("仅仅同场不会被写成已经知道这段恋情", async () => {
    const c = ctx(new ForcedMind({ witness_judge: "ordinary", witness_react: "keep_quiet" }));
    c.state.actors.lewis.scene = "saloon";
    c.state.actors.marnie.scene = "saloon";
    c.state.actors.gus.scene = "saloon";
    const v0 = buildView(c, "gus");
    assert.equal(v0.beliefs.length, 0);
    assert.equal(v0.relationships.find((r) => r.other === "lewis")?.iSuspectTheyHide ?? false, false);
    assert.equal(c.social.secrets[0]!.knowers.length, 0);
    await witnessReaction(c, "gus", "meeting", ["lewis", "marnie"]);
    assert.ok(c.social.observations.some((o) => o.observer === "gus"));
    const texts = [
      ...c.today.gus,
      ...c.social.observations.filter((o) => o.observer === "gus").map((o) => o.text),
      JSON.stringify(buildView(c, "gus")),
    ].join("\n");
    assert.equal(AFFAIR_LEAK.test(texts), false, texts);
    assert.ok(!c.social.secrets[0]!.knowers.includes("gus"), "ordinary 判断不应写入 knowers");
    const vg = buildView(c, "gus");
    assert.equal(vg.relationships.find((r) => r.other === "lewis")?.iSuspectTheyHide ?? false, false);
    assert.ok(vg.observationsRecent.some((o) => o.text.includes("看见")));
    assert.ok(vg.beliefs.some((b) => b.kind === "ordinary"));
  });

  test("只有自己判断为「有隐瞒」时，引擎内部对照表才会记下，prompt 仍不注入全局结论", async () => {
    const c = ctx(new ForcedMind({ witness_judge: "guessed_hidden", witness_react: "keep_quiet" }));
    c.state.actors.lewis.scene = "saloon";
    c.state.actors.marnie.scene = "saloon";
    c.state.actors.gus.scene = "saloon";
    await witnessReaction(c, "gus", "meeting", ["lewis", "marnie"]);
    assert.ok(c.social.secrets[0]!.knowers.includes("gus"));
    const vg = buildView(c, "gus");
    assert.equal(vg.relationships.find((r) => r.other === "marnie")?.iSuspectTheyHide, true);
    const blob = JSON.stringify(vg);
    assert.ok(!blob.includes("这是秘密约会"));
    assert.ok(!blob.includes("你已经知道他们的关系"));
    assert.ok(c.today.gus.every((t) => !/恋情|秘密约会/.test(t)));
  });

  test("拜托保密只写入对方亲身经历到的请求，不把秘密结论写进对方记忆；答应只记承诺", async () => {
    const c = ctx(new ForcedMind({ witness_judge: "seems_off", witness_react: "keep_quiet" }));
    c.state.actors.lewis.scene = "saloon";
    c.state.actors.marnie.scene = "saloon";
    c.state.actors.gus.scene = "saloon";
    await witnessReaction(c, "gus", "meeting", ["lewis", "marnie"]);
    const matter = registerSensitive(c, { actors: ["lewis", "marnie"], scene: "saloon", intendedPrivate: true, sourceKind: "private_meeting" }, ["gus"]);
    const client = new MockJevClient((_input, questions) => {
      const q = questions[0]!;
      if (q.type === "predicate") return [{ type: "predicate", name: q.name, probability: 0.99 }];
      const ids = q.type === "choice" ? q.choices.map((x) => x.value) : [];
      const probabilities = Object.fromEntries(ids.map((id) => [id, id === "seems_off" ? 1 : 0]));
      return [{ type: "choice", name: q.type === "choice" ? q.name : "q", choice: "seems_off", probabilities }];
    });
    c.mind = new JevMind({ client });
    await requestSecrecy(c, "marnie", "gus", matter);
    const gusTexts = [
      ...c.today.gus,
      ...c.social.observations.filter((o) => o.observer === "gus").map((o) => o.text),
      ...c.social.memories.filter((m) => m.participants.includes("gus")).map((m) => m.text),
    ].join("\n");
    assert.ok(/拜托.*别把/.test(gusTexts), gusTexts);
    assert.equal(AFFAIR_LEAK.test(gusTexts), false, gusTexts);
    const promised = c.social.commitments.find((x) => x.kind === "keep_secret" && x.from === "gus" && x.to === "marnie" && x.status === "open");
    assert.ok(promised);
    assert.equal(promised!.detail.about, undefined);
    assert.ok(promised!.detail.matterId);
    const view = buildView(c, "gus");
    const cm = view.facts.openCommitments.find((x) => x.kind === "keep_secret");
    assert.ok(cm);
    assert.equal(JSON.stringify(cm!.detail).includes("lewis_marnie"), false);
    assert.ok(String(cm!.detail.referred).includes("答应过"));
  });
});

describe("JevMind（mock，不打真实网络）", () => {
  test("用返回的概率采样，忽略 Jev 的 choice 字段", async () => {
    const client = new MockJevClient((_input, questions) => {
      const q = questions[0]!;
      if (q.type === "choice") {
        return [{ type: "choice", name: q.name, choice: "spread", probabilities: { keep_quiet: 0.9, spread: 0.05, confront: 0.05 } }];
      }
      throw new Error("unexpected");
    });
    const mind = new JevMind({ client });
    const c = ctx(mind);
    const res = await mind.decide({
      trigger: "witness_react", npc: "gus", question: "你怎么办？", roll: 0.1,
      view: buildView(c, "gus"),
      options: [
        { id: "keep_quiet", label: "装作没看见", weight: 1 },
        { id: "spread", label: "传出去", weight: 1 },
        { id: "confront", label: "去问", weight: 1 },
      ],
    });
    assert.equal(res.choice, "keep_quiet");
    assert.equal(res.source, "jev");
    assert.ok(res.probabilities);
    assert.ok(Math.abs((res.probabilities!.keep_quiet ?? 0) - 0.9) < 1e-9);
  });

  test("请求失败会回退 RuleMind，模拟不崩", async () => {
    const client = new MockJevClient(() => { throw new Error("Jev HTTP 500"); });
    const mind = new JevMind({ client });
    const c = ctx(mind);
    const res = await mind.decide({
      trigger: "daily_intent", npc: "shane", question: "今天怎么过？", roll: 0.01,
      view: buildView(c, "shane"),
      options: [
        { id: "routine", label: "照常", weight: 3 },
        { id: "dry_out", label: "少喝", weight: 1 },
      ],
    });
    assert.equal(res.source, "fallback");
    assert.ok(["routine", "dry_out"].includes(res.choice));
    assert.equal(mind.calls[0]!.fellBack, true);
    assert.equal(mind.calls[0]!.status, "error");
    assert.ok(!JSON.stringify(mind.calls).includes("AI_GATEWAY"));
  });

  test("用会失败的 Jev 跑 3 天：回退规则，金币仍守恒", async () => {
    const mind = new JevMind({ client: new MockJevClient(() => { throw new Error("offline"); }) });
    const r = await runSimulation({ seed: 3, days: 3, mode: "social", mind });
    assert.ok(r.goldConserved);
    assert.ok(r.social!.intentLog.every((x) => x.source === "fallback"));
    assert.ok((mind.stats() as { fallbacks: number }).fallbacks > 0);
  });
});

describe("Jev 输入里的选项权重与先验", () => {
  test("buildJevInput 列出引擎权重和归一化先验，并要求按记忆调整", () => {
    const c = ctx();
    const req: DecideRequest = {
      trigger: "daily_intent",
      npc: "marnie",
      question: "今天你想怎么过？只能从选项里选一个。",
      roll: 0.3,
      view: buildView(c, "marnie"),
      options: [
        { id: "routine", label: "照常过日子", consequence: "没有特别倾向", weight: 3 },
        { id: "keep_to_self", label: "今天想一个人待着", weight: 1 },
      ],
    };
    const text = buildJevInput(req);
    assert.ok(text.includes("引擎权重 3.000"), text);
    assert.ok(text.includes("先验 0.750"), text);
    assert.ok(text.includes("引擎权重 1.000"), text);
    assert.ok(text.includes("先验 0.250"), text);
    assert.ok(text.includes("不要忽略权重"), text);
    assert.ok(text.includes("不要在上下文明显相反时照抄先验"), text);
    const off = buildJevInput(req, { includePriors: false });
    assert.equal(/引擎权重/.test(off), false, off);
    assert.equal(/先验/.test(off), false, off);
    assert.equal(/不要忽略权重/.test(off), false, off);
  });

  test("questionsForOptions 的选项描述也带权重和先验", () => {
    const opts = [
      { id: "routine", label: "照常过日子", weight: 3 },
      { id: "keep_to_self", label: "今天想一个人待着", weight: 1 },
      { id: "meet_lewis", label: "想见刘易斯一面", weight: 0 },
    ];
    const qs = questionsForOptions("daily_intent", "今天你想怎么过？", opts);
    const q = qs[0]!;
    assert.equal(q.type, "choice");
    if (q.type !== "choice") return;
    assert.ok(q.instructions.includes("不要忽略权重"));
    const routine = q.choices.find((x) => x.value === "routine")?.description ?? "";
    assert.ok(routine.includes("引擎权重 3.000"), routine);
    assert.ok(routine.includes("先验 0.750"), routine);
    const bare = questionsForOptions("daily_intent", "今天你想怎么过？", opts, false);
    const b = bare[0]!;
    assert.equal(b.type, "choice");
    if (b.type !== "choice") return;
    assert.equal(/引擎权重/.test(b.instructions + b.choices.map((x) => x.description).join("\n")), false);
  });

  test("dailyIntentOptions 与引擎公式一致（玛妮：欲望/压力/蛋/酒瘾）", () => {
    const c = ctx();
    const m = inner(c, "marnie");
    const sh = inner(c, "shane");
    m.desire = 0.27;
    m.stress = 41.6875;
    m.traits.worry = 61.5;
    sh.drinkStreak = 2;
    // genesis 已有 2 枚蛋；再加 6 枚到 8
    changeQty(c.state, [], "marnie", "egg", 6);
    const opts = dailyIntentOptions(c, "marnie");
    const w = Object.fromEntries(opts.map((o) => [o.id, o.weight]));
    assert.equal(w.routine, 3);
    assert.equal(w.seek_company, 0.8 + 45 / 100);
    assert.equal(w.keep_to_self, 0.5 + 41.6875 / 100);
    assert.equal(w.watch_over_shane, 1 + 2 * 0.5 + 61.5 / 60);
    assert.equal(w.meet_lewis, 0.3 + 0.27 * 2);
    assert.equal(w.sell_eggs, 1.3);
    const priors = weightsToProbabilities(opts);
    const sum = opts.reduce((s, o) => s + o.weight, 0);
    assert.ok(Math.abs((priors.routine ?? 0) - 3 / sum) < 1e-12);
  });
});

