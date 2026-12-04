/** 真实 Jev 冒烟：打一次 /v1/decisions，用返回的概率采样。默认不进 pnpm test。
 * 用法：pnpm jev:smoke
 * 密钥只读环境变量，绝不打印。 */
import { HttpJevClient, questionsForOptions } from "../src/npc/jev-client.ts";
import { JevMind } from "../src/npc/jev-mind.ts";
import { sampleFromProbabilities } from "../src/npc/sample.ts";
import { InMemoryStore } from "../src/npc/memory.ts";
import { newWorld } from "../src/engine.ts";
import { buildView, newCtx } from "../src/npc/state.ts";

const keySet = Boolean(process.env.AI_GATEWAY_API_KEY);
console.log("AI_GATEWAY_API_KEY 已设置:", keySet);
if (!keySet) {
  console.error("没有 AI_GATEWAY_API_KEY，无法做真实探测。");
  process.exitCode = 1;
  process.exit(1);
}

const client = new HttpJevClient({ timeoutMs: 30_000 });
const input = "酒馆老板看见镇长和牧场主人坐在角落、小声说话、很快离开。旁边没有别人挨着他们坐。这两人平时很少这样单独凑在一起。老板自己还没有下结论。";

const predicateQs = questionsForOptions("witness_judge", "这是否不像普通客人聊天？", [
  { id: "seems_off", label: "不像普通聊天，有点不对劲", weight: 1 },
  { id: "ordinary", label: "就像普通客人聊天", weight: 1 },
]);
const t0 = Date.now();
const predAnswers = await client.decide(input, predicateQs);
const predMs = Date.now() - t0;
const pred = predAnswers[0];
if (!pred || pred.type !== "predicate") throw new Error("预期 predicate 答案");
console.log("predicate 成功:", JSON.stringify({ name: pred.name, probability: pred.probability, ms: predMs }));
const roll = 0.5;
const sampledPred = roll < pred.probability ? "seems_off" : "ordinary";
console.log("用 roll=0.5 采样:", sampledPred, "(未使用模型的二分结论，只用 probability)");

const choiceQs = questionsForOptions("witness_react", "根据「有点不对劲」的看法，你打算怎么办？", [
  { id: "keep_quiet", label: "装作没看见", consequence: "不说出去", weight: 1 },
  { id: "spread", label: "跟别人说说你看到的", consequence: "会按你的观察传出去", weight: 1 },
  { id: "confront", label: "私下找当事人问起刚才看到的事", weight: 1 },
]);
const t1 = Date.now();
const choiceAnswers = await client.decide(input, choiceQs);
const choiceMs = Date.now() - t1;
const ch = choiceAnswers[0];
if (!ch || ch.type !== "choice") throw new Error("预期 choice 答案");
const ids = ["keep_quiet", "spread", "confront"];
const picked = sampleFromProbabilities(ids, ch.probabilities, 0.42);
console.log("choice 成功:", JSON.stringify({ jevArgmax: ch.choice, probabilities: ch.probabilities, sampledWithRoll042: picked, ignoredArgmax: picked !== ch.choice, ms: choiceMs }));

const { state } = newWorld();
const mind = new JevMind({ client, timeoutMs: 30_000 });
const c = newCtx({ seed: 1, state, mind, memory: new InMemoryStore() });
const res = await mind.decide({
  trigger: "daily_intent",
  npc: "gus",
  question: "今天你想怎么过？只能从选项里选一个。",
  roll: 0.3,
  view: buildView(c, "gus"),
  options: [
    { id: "routine", label: "照常过日子", weight: 3 },
    { id: "look_after_shane", label: "多留意谢恩", weight: 1 },
    { id: "keep_bar_lively", label: "把酒馆做热闹", weight: 1 },
  ],
});
console.log("JevMind.decide 成功:", JSON.stringify({ choice: res.choice, source: res.source, probabilities: res.probabilities, reason: res.reason }));
console.log("探测结果: 成功");
