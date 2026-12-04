import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, describe } from "node:test";
import { newWorld, settleDurations } from "../src/engine.ts";
import { changeQty, fold } from "../src/ledger.ts";
import { NPCS } from "../src/types.ts";
import { countKinds, loanLoops, repetition } from "../src/npc/analysis.ts";
import { CursorSdkMind, extractJson, type AgentLike, type SdkLike } from "../src/npc/cursor-mind.ts";
import { execLedger } from "../src/npc/ledger-bridge.ts";
import { InMemoryStore, MarkdownMemoryStore, initialProfile, initialRelationships } from "../src/npc/memory.ts";
import { RuleMind } from "../src/npc/mind.ts";
import { gossipRound, startRumor } from "../src/npc/rumors.ts";
import { applyRanchNeglect, runSimulation, wageUnpaid } from "../src/npc/sim.ts";
import { dailyIntents, payWageDue } from "../src/npc/social.ts";
import { RELATIONS, PERSONAS, buildView, inner, logEvent, newCtx, repeatPenalty } from "../src/npc/state.ts";
import type { DecideRequest, NpcId, NpcMind } from "../src/npc/types.ts";
import { goldOf, qtyOf, deepClone } from "../src/util.ts";

function ctx(mind: NpcMind = new RuleMind()) {
  const { state } = newWorld();
  return newCtx({ seed: 7, state, mind, memory: new InMemoryStore() });
}

describe("关系配置", () => {
  test("有向关系：每条都有出处，双方都是镇上的 NPC，数值在范围内", () => {
    for (const r of RELATIONS) {
      assert.ok(NPCS.includes(r.from) && NPCS.includes(r.to), `${r.from}>${r.to}`);
      assert.ok(r.source && r.source.length > 3);
      for (const v of [r.affection, r.trust, r.grievance]) assert.ok(v >= 0 && v <= 100);
    }
    const keys = new Set(RELATIONS.map((r) => `${r.from}>${r.to}`));
    assert.equal(keys.size, RELATIONS.length, "没有重复的有向关系");
  });
  test("克林特补上了基础关系（进得了故事）", () => {
    assert.ok(RELATIONS.some((r) => r.from === "clint") && RELATIONS.some((r) => r.to === "clint"));
  });
  test("不伪造不在镇上的角色", () => {
    const text = JSON.stringify(RELATIONS.map((r) => [r.from, r.to])) + JSON.stringify(Object.keys(PERSONAS));
    for (const n of ["emily", "jodi", "pam", "jas"]) assert.ok(!text.includes(n));
  });
  test("有向：玛妮眼中的谢恩 ≠ 谢恩眼中的玛妮", () => {
    const a = RELATIONS.find((r) => r.from === "marnie" && r.to === "shane")!;
    const b = RELATIONS.find((r) => r.from === "shane" && r.to === "marnie")!;
    assert.notEqual(a.type, b.type);
  });
});

describe("两周无玩家模拟", () => {
  test("可复现：同一种子两次结果完全一致，不同种子不同", async () => {
    const a = await runSimulation({ seed: 3, days: 14, mode: "social" });
    const b = await runSimulation({ seed: 3, days: 14, mode: "social" });
    const c = await runSimulation({ seed: 4, days: 14, mode: "social" });
    assert.deepEqual(a.social!.events, b.social!.events);
    assert.deepEqual(a.state, b.state);
    assert.notDeepEqual(a.social!.events, c.social!.events);
  });
  test("金币守恒、账本重放一致，模拟能越过一周而不 weekEnded", async () => {
    for (const mode of ["legacy", "social"] as const) {
      const r = await runSimulation({ seed: 5, days: 14, mode });
      assert.ok(r.state.day >= 14);
      assert.equal(r.state.weekEnded, false);
      assert.ok(r.goldConserved);
      assert.deepEqual(fold(r.ledger), r.state, `${mode} 重放`);
      assert.equal(r.snaps.length, 14);
    }
  });
  test("多个种子里新行为真的会触发，且没有借还式死循环", async () => {
    const total: Record<string, number> = {};
    for (let seed = 1; seed <= 8; seed++) {
      const r = await runSimulation({ seed, days: 14, mode: "social" });
      for (const [k, v] of Object.entries(countKinds(r.social!.events))) total[k] = (total[k] ?? 0) + v;
      assert.ok(!loanLoops(r.social!.events).some((l) => l.cycles >= 3), `seed ${seed} 借还循环`);
      assert.ok(Math.max(...repetition(r.social!.events).map((x) => x.maxConsecutiveDays)) <= 7);
    }
    for (const k of ["persuade_accepted", "persuade_refused", "secret_meeting", "invite_accepted", "invite_declined", "goods_accepted", "art_bought", "shifts_cut"]) {
      assert.ok((total[k] ?? 0) > 0, `${k} 一次都没触发`);
    }
  });
  test("承诺的结果由引擎掷骰：一个“永远选第一项”的模型也不会让谢恩每次都毁约", async () => {
    class FirstMind extends RuleMind {
      override decide(req: DecideRequest) { return Promise.resolve({ choice: req.options[0]!.id, reason: "总选第一个", source: "rule" as const }); }
    }
    let kept = 0, broken = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const r = await runSimulation({ seed, days: 14, mode: "social", mind: new FirstMind() });
      kept += countKinds(r.social!.events).promise_kept ?? 0;
      broken += countKinds(r.social!.events).promise_broken ?? 0;
    }
    assert.ok(kept > 0 && broken > 0, `kept=${kept} broken=${broken}`);
  });
  test("守信特质会漂移，但被限制在基线 ±30", async () => {
    const r = await runSimulation({ seed: 2, days: 14, mode: "social" });
    const n = r.social!.npcs.shane;
    assert.ok(Math.abs(n.traits.reliability - n.baseTraits.reliability) <= 30);
  });
});

describe("引擎校验与回退", () => {
  test("非法账本动作被 preflight 拒绝，状态不变", () => {
    const c = ctx();
    const before = deepClone(c.state);
    const r = execLedger(c, "penny", { id: "buy.gus.beer", rule: "buy", args: { shop: "gus", item: "beer", qty: 1 } });
    assert.equal(r.ok, false);
    assert.deepEqual(c.state, before);
  });
  test("模型返回不在选项里的意图 → 回退 routine", async () => {
    const bad: NpcMind = { name: "bad", decide: async () => ({ choice: "print_money", reason: "x", source: "rule" }), reflect: async () => ({ notes: "", source: "rule" }), speak: async () => "" };
    const c = ctx(bad);
    await dailyIntents(c);
    for (const id of NPCS) assert.equal(c.social.npcs[id].intent!.id, "routine");
  });
  test("视图标注记忆可能过时，事实来自引擎", () => {
    const c = ctx();
    const v = buildView(c, "marnie", "旧笔记");
    assert.equal(v.memoryNote.mayBeStale, true);
    assert.equal(v.facts.gold, goldOf(c.state, "marnie"));
    assert.ok(v.relationships.some((r) => r.other === "shane" && r.type.includes("姑母")));
  });
});

describe("流言与降权", () => {
  test("流言只在碰面的人之间传，每传一次可信度下降，且会衰减", async () => {
    const c = ctx();
    c.state.actors.gus.scene = "square"; c.state.actors.leah.scene = "square"; c.state.actors.penny.scene = "forge";
    const ru = startRumor(c, "shane_unpaid_tab", "shane", ["gus"], "gus", true);
    for (let i = 0; i < 80 && !ru.holders.leah; i++) await gossipRound(c);
    assert.ok(ru.holders.leah, "同场景最终会传到");
    assert.ok(ru.holders.leah!.cred < ru.holders.gus!.cred, "可信度逐次下降");
    assert.equal(ru.holders.penny, undefined, "不在场的人不会听到（不是全局广播）");
    assert.equal(ru.holders.leah!.from, "gus");
  });
  test("隔日换场景碰面也可以传，仍不是全局广播", async () => {
    const c = ctx();
    c.state.actors.gus.scene = "ranch";
    c.state.actors.leah.scene = "square";
    c.state.actors.penny.scene = "forge";
    const ru = startRumor(c, "shane_broke_promise", "shane", ["marnie"], "gus", true);
    await gossipRound(c);
    assert.ok(!("leah" in ru.holders) || ru.holders.leah === undefined, "当天不在同一场景，传不到");
    c.state.tick += 4;
    c.state.actors.gus.scene = "saloon";
    c.state.actors.leah.scene = "saloon";
    c.state.actors.penny.scene = "forge";
    for (let i = 0; i < 80 && !ru.holders.leah; i++) await gossipRound(c);
    assert.ok(ru.holders.leah, "第二天在酒馆遇到就会传到");
    assert.ok(ru.holders.leah!.cred < ru.holders.gus!.cred);
    assert.equal(ru.holders.penny, undefined, "还在铁匠铺的佩妮听不到");
  });
  test("构造状态下可走到发不出工钱和迟发", () => {
    const c = ctx();
    const have = goldOf(c.state, "marnie");
    // 把多余的金币转到皮埃尔名下，保持守恒（不能直接销毁金币，否则账本不变量会失败）
    changeQty(c.state, [], "marnie", "gold", -(have - 50));
    changeQty(c.state, [], "pierre", "gold", have - 50);
    c.state.actors.shane.scene = "ranch";
    const started = execLedger(c, "shane", { id: "work.ranch", rule: "ranch_shift", args: {} });
    assert.equal(started.ok, true);
    const dur = settleDurations(c.state);
    assert.ok(dur.narration.includes("工钱没有到手"));
    c.state = dur.state;
    if (dur.event) c.ledger.push(dur.event);
    wageUnpaid(c);
    assert.ok(c.social.events.some((e) => e.kind === "wage_unpaid"));
    assert.ok(c.social.commitments.some((x) => x.kind === "wage_due" && x.status === "open"));
    changeQty(c.state, [], "pierre", "gold", -80);
    changeQty(c.state, [], "marnie", "gold", 80);
    c.state.actors.marnie.scene = "ranch";
    c.state.actors.shane.scene = "ranch";
    payWageDue(c);
    assert.ok(c.social.events.some((e) => e.kind === "wage_paid_late"));
    assert.ok(c.social.commitments.some((x) => x.kind === "wage_due" && x.status === "paid"));
  });
  test("谢恩误工当天会少产新下的蛋，金币仍守恒", () => {
    const c = ctx();
    const gold0 = Object.values(c.state.items).filter((i) => i.type === "gold").reduce((s, i) => s + i.qty, 0);
    const before = qtyOf(c.state, "marnie", "egg");
    changeQty(c.state, [], "marnie", "egg", 3);
    inner(c, "shane").missedShiftToday = true;
    inner(c, "shane").ranchNeglectedToday = true;
    applyRanchNeglect(c, 3);
    assert.equal(qtyOf(c.state, "marnie", "egg"), before + 1);
    const gold1 = Object.values(c.state.items).filter((i) => i.type === "gold").reduce((s, i) => s + i.qty, 0);
    assert.equal(gold1, gold0);
    assert.ok(c.social.events.some((e) => e.kind === "ranch_neglected"));
  });
  test("近期同类事件降权", () => {
    const c = ctx();
    assert.equal(repeatPenalty(c, "persuade_refused"), 1);
    logEvent(c, "persuade_refused", ["marnie", "shane"], "x");
    logEvent(c, "persuade_refused", ["marnie", "shane"], "y");
    assert.ok(Math.abs(repeatPenalty(c, "persuade_refused") - 0.36) < 1e-9);
  });
});

describe("MarkdownMemoryStore", () => {
  test("生成三份文档，追加/整理/检索/指纹可用，智能体改乱结构也不崩", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "npcmem-"));
    const m = new MarkdownMemoryStore(dir);
    await m.init("shane", { profile: initialProfile("shane"), relationships: initialRelationships("shane") });
    for (const f of ["profile.md", "relationships.md", "memories.md"]) assert.ok(fs.existsSync(path.join(dir, "shane", f)));
    const fp0 = m.fingerprint("shane");
    await m.append("shane", { tick: 1, day: 1, period: "morning", kind: "x", text: "玛妮劝我少喝点", others: ["marnie"] });
    assert.notEqual(m.fingerprint("shane"), fp0);
    assert.ok((await m.summary("shane")).includes("玛妮劝我少喝点"));
    assert.equal((await m.retrieveByRelation("shane", "marnie", 3)).length, 1);
    await m.consolidate("shane", 1, "第一天回顾", "我更清楚自己了");
    assert.ok(fs.readFileSync(path.join(dir, "shane", "profile.md"), "utf8").includes("我更清楚自己了"));
    fs.writeFileSync(path.join(dir, "shane", "memories.md"), "智能体乱写的内容");
    await m.append("shane", { tick: 2, day: 1, period: "evening", kind: "x", text: "又喝了", others: [] });
    assert.ok(fs.readFileSync(path.join(dir, "shane", "memories.md"), "utf8").includes("又喝了"));
    assert.equal(m.workdir("shane"), path.join(dir, "shane"));
  });
});

describe("CursorSdkMind（mock SDK）", () => {
  function mockSdk(script: (prompt: string) => { status?: "finished" | "error"; result?: string; delayMs?: number; throwOnSend?: boolean }) {
    const disposed: string[] = [];
    const created: string[] = [];
    const sdk: SdkLike = {
      Agent: {
        async create(opts) {
          const cwd = (opts.local as { cwd: string }).cwd;
          created.push(cwd);
          const agent: AgentLike = {
            agentId: `agent-${created.length}`,
            async send(prompt: string) {
              const s = script(prompt);
              if (s.throwOnSend) throw new Error("boom");
              let cancelled = false;
              return {
                id: `run-${Math.random().toString(36).slice(2, 6)}`,
                async wait() {
                  if (s.delayMs) await new Promise((r) => setTimeout(r, s.delayMs));
                  if (cancelled) return { status: "cancelled" as const };
                  return { status: s.status ?? "finished", result: s.result, usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 }, error: s.status === "error" ? { message: "失败" } : undefined };
                },
                async cancel() { cancelled = true; },
              };
            },
            async [Symbol.asyncDispose]() { disposed.push(`agent-${created.length}`); },
          };
          return agent;
        },
      },
    };
    return { sdk, disposed, created };
  }
  const req = (npc: NpcId = "shane"): DecideRequest => ({
    trigger: "daily_intent", npc, question: "q", roll: 0.1,
    view: buildView(ctx(), npc),
    options: [{ id: "routine", label: "照常", weight: 3 }, { id: "dry_out", label: "忍一忍", weight: 1 }],
  });
  const store = () => new MarkdownMemoryStore(fs.mkdtempSync(path.join(os.tmpdir(), "npcmind-")));

  test("合法 JSON → 采用并记录 agentId/runId；cwd 是该 NPC 的记忆目录；close 时释放智能体", async () => {
    const mem = store(); await mem.init("shane", { profile: "p", relationships: "r" });
    const { sdk, disposed, created } = mockSdk(() => ({ result: '好的\n```json\n{"choice":"dry_out","reason":"想忍一忍"}\n```' }));
    const mind = new CursorSdkMind({ memory: mem, sdk, npcs: ["shane"] });
    const r = await mind.decide(req());
    assert.equal(r.choice, "dry_out"); assert.equal(r.source, "cursor");
    assert.equal(mind.calls[0]!.status, "ok"); assert.ok(mind.calls[0]!.agentId && mind.calls[0]!.runId);
    assert.ok(created[0]!.endsWith(path.join("", "shane")));
    await mind.decide(req());
    assert.equal(created.length, 1, "一个 NPC 复用同一个智能体");
    await mind.close();
    assert.equal(disposed.length, 1);
  });
  test("不合法选项/垃圾输出/run error/超时/启动失败/超预算 → 都回退规则并记日志", async () => {
    const mem = store(); await mem.init("shane", { profile: "p", relationships: "r" });
    const cases: [string, (p: string) => object, Partial<ConstructorParameters<typeof CursorSdkMind>[0]>, string][] = [
      ["invalid", () => ({ result: '{"choice":"print_money","reason":"x"}' }), {}, "invalid"],
      ["garbage", () => ({ result: "我选择躺平" }), {}, "invalid"],
      ["run_error", () => ({ status: "error" }), {}, "run_error"],
      ["timeout", () => ({ delayMs: 200, result: '{"choice":"dry_out","reason":"x"}' }), { timeoutMs: 20 }, "timeout"],
      ["start_error", () => ({ throwOnSend: true }), {}, "start_error"],
    ];
    for (const [name, script, opts, status] of cases) {
      const { sdk } = mockSdk(script as never);
      const mind = new CursorSdkMind({ memory: mem, sdk, npcs: ["shane"], ...opts });
      const r = await mind.decide(req());
      assert.equal(r.source, "fallback", name);
      assert.ok(["routine", "dry_out"].includes(r.choice));
      assert.equal(mind.calls[0]!.status, status, name);
      await mind.close();
    }
    const { sdk } = mockSdk(() => ({ result: '{"choice":"dry_out","reason":"x"}' }));
    const mind = new CursorSdkMind({ memory: mem, sdk, npcs: ["shane"], maxDecide: 1 });
    assert.equal((await mind.decide(req())).source, "cursor");
    assert.equal((await mind.decide(req())).source, "fallback");
    assert.equal(mind.calls[1]!.status, "budget");
    await mind.close();
  });
  test("未被驱动的 NPC 不会调 SDK；并发上限生效", async () => {
    const mem = store(); await mem.init("shane", { profile: "p", relationships: "r" }); await mem.init("gus", { profile: "p", relationships: "r" });
    let live = 0, peak = 0;
    const { sdk, created } = mockSdk(() => ({ delayMs: 30, result: '{"choice":"routine","reason":"x"}' }));
    const orig = sdk.Agent.create;
    sdk.Agent.create = async (o) => { const a = await orig(o); const s = a.send.bind(a); a.send = async (p) => { const run = await s(p); const w = run.wait.bind(run); run.wait = async () => { live++; peak = Math.max(peak, live); const x = await w(); live--; return x; }; return run; }; return a; };
    const mind = new CursorSdkMind({ memory: mem, sdk, npcs: ["shane"], concurrency: 1 });
    const r = await mind.decide(req("gus"));
    assert.equal(r.source, "fallback"); assert.equal(created.length, 0);
    await Promise.all([mind.decide(req()), mind.decide(req()), mind.decide(req())]);
    assert.equal(peak, 1);
    await mind.close();
  });
  test("夜间回顾：返回 notes/selfImage，并统计记忆文档是否真的被改动", async () => {
    const mem = store(); await mem.init("shane", { profile: initialProfile("shane"), relationships: initialRelationships("shane") });
    const { sdk } = mockSdk((p) => {
      if (p.includes("夜间回顾")) fs.appendFileSync(path.join(mem.workdir("shane"), "memories.md"), "\n智能体写的笔记\n");
      return { result: '{"notes":"今天挺糟","selfImage":"我又食言了"}' };
    });
    const mind = new CursorSdkMind({ memory: mem, sdk, npcs: ["shane"] });
    const r = await mind.reflect({ npc: "shane", day: 1, view: buildView(ctx(), "shane"), dayEvents: ["x"] });
    assert.equal(r.source, "cursor"); assert.equal(r.selfImage, "我又食言了");
    assert.equal(mind.calls[0]!.memoryChanged, true);
    await mind.close();
  });
  test("extractJson 容忍围栏和前后文字", () => {
    assert.deepEqual(extractJson('xx {"a":1} yy'), { a: 1 });
    assert.equal(extractJson("没有 json"), null);
  });
  test("用 CursorSdkMind(mock) 跑 3 天模拟：非法回答不破坏引擎，金币守恒", async () => {
    const mem = store();
    const { sdk } = mockSdk((p) => (p.includes("夜间回顾") ? { result: '{"notes":"ok"}' } : p.includes("台词") ? { result: '{"say":"哼"}' } : { result: '{"choice":"nope"}' }));
    const mind = new CursorSdkMind({ memory: mem, sdk, npcs: ["shane", "marnie"], maxCalls: 50, maxDecide: 20 });
    const r = await runSimulation({ seed: 1, days: 3, mode: "social", mind, memory: mem, speakBudget: 2 });
    assert.ok(r.goldConserved);
    assert.ok(mind.calls.length > 0 && mind.calls.every((c) => c.status !== "start_error"));
  });
});
