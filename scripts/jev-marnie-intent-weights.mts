/** 探测：给 Jev 的玛妮 daily_intent 加上引擎权重/先验后，再测 A/B/C 三套上下文的概率。
 * 不跑多日模拟。密钥只读环境变量，绝不打印、不写入结果文件。 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { newWorld } from "../src/engine.ts";
import { changeQty } from "../src/ledger.ts";
import { goldOf, qtyOf } from "../src/util.ts";
import { InMemoryStore } from "../src/npc/memory.ts";
import { RuleMind } from "../src/npc/mind.ts";
import { HttpJevClient, questionsForOptions } from "../src/npc/jev-client.ts";
import { buildJevInput } from "../src/npc/jev-mind.ts";
import { dailyIntentOptions } from "../src/npc/social.ts";
import { weightsToProbabilities } from "../src/npc/sample.ts";
import { buildView, inner, newCtx } from "../src/npc/state.ts";
import type { DecideOption } from "../src/npc/types.ts";

const OUT = process.env.JEV_MEASURE_OUT
  ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../workspace/jev-marnie-intent-weights.json");

const OLD: Record<string, Record<string, number>> = {
  A: { routine: 0.16, keep_to_self: 0.01, watch_over_shane: 0.50, meet_lewis: 0.04, sell_eggs: 0.29 },
  B: { keep_to_self: 0.94, meet_lewis: 0.01 },
  C: { keep_to_self: 0.95, meet_lewis: 0.01, watch_over_shane: 0.04 },
};

const BIO = "谢恩的姑母兼房东，牧场收支紧，心里装着谢恩，也有一段不愿公开的心事（刘易斯）。";

type CtxSpec = {
  id: "A" | "B" | "C";
  title: string;
  day: number;
  desire: number;
  stress: number;
  mood: number;
  worry: number;
  drinkStreak: number;
  eggs: number;
  gold: number;
  selfImage: string;
  memory: string;
  notes: string;
};

const CONTEXTS: CtxSpec[] = [
  {
    id: "A",
    title: "Day-1 早晨（几乎没有谨慎记忆）",
    day: 1,
    desire: 0.15,
    stress: 40,
    mood: 55,
    worry: 60,
    drinkStreak: 0,
    eggs: 2,
    gold: 700,
    selfImage: BIO,
    memory: "（还没有笔记）\n最近记录：\n",
    notes: "第1天早晨、尚未发生社交。欲望起点 0.15，压力基线 40，蛋 2 枚（创世），谢恩酒瘾天数 0。",
  },
  {
    id: "B",
    title: "Day-3 早晨（第2天闷家笔记之后、牧场约会之前）",
    day: 3,
    desire: 0.27,
    stress: 41.6875,
    mood: 55,
    worry: 61.5,
    drinkStreak: 2,
    eggs: 8,
    gold: 540,
    selfImage: "谢恩的姑母。今儿没出门，也没再劝谢恩。把话咽回去，心里还是不踏实。",
    memory: [
      "下午跟谢恩说少喝点，他连句嗯都没有。我没恼，就是心里堵得慌。明儿还得盯着，可不能把他逼跑了。",
      "第2天：今儿没出门，也没再劝谢恩。蛋攒了几枚，口袋却更瘪。他人在家，我把话咽回去，心里还是不踏实。",
      "最近记录：",
      "- 第1天下午：玛妮劝谢恩少喝点，谢恩没接话。",
    ].join("\n"),
    notes: "经过两夜：欲望 0.15+0.06*2=0.27（约会在第3天傍晚才发生）。D1 下午劝说被拒压力+3，两夜各向 40 漂移 25%，早晨压力 41.6875。谢恩 D1、D2 晚喝酒，D2 夜酒瘾=2，操心 +1.5→61.5。蛋 2+3+3=8（前两夜无疏于照料）。金币为 D2 日终 540（两天工钱）。自我认知无存档，按第2天笔记重建。",
  },
  {
    id: "C",
    title: "Day-8 早晨（牧场约会与谨慎笔记之后、铁匠铺约会之前）",
    day: 8,
    desire: 0.30,
    stress: 40.9542,
    mood: 56.32,
    worry: 65.715,
    drinkStreak: 4,
    eggs: 13,
    gold: 620,
    selfImage: "谢恩的姑母，心事仍不敢说。没给谢恩排班，看他连着喝我不放心。人在家，我心里更沉。",
    memory: [
      "下午跟谢恩说少喝点，他连句嗯都没有。我没恼，就是心里堵得慌。明儿还得盯着，可不能把他逼跑了。",
      "第2天：今儿没出门，也没再劝谢恩。蛋攒了几枚，口袋却更瘪。他人在家，我把话咽回去，心里还是不踏实。",
      "第3天：上午劝谢恩少喝，他又装没听见。傍晚刘易斯应约来了，门一关，心里又热又虚。夜里谢恩宿醉上工，少产一枚蛋，我别提多揪心。",
      "第4天：今儿闷在牧场，没再劝谢恩，也没去找刘易斯。蛋又多了几枚，钱又少一截。昨儿的揪心还在，我硬把它按住了。",
      "第5天：上午又劝谢恩少喝，他还是不吭声。我说不再多嘴，心里却更挂着。蛋又攒了几枚，刘易斯那边今儿没动静。",
      "第6天：今儿没再劝他。夜里他又宿醉上工，少了一枚蛋。筐里蛋少了，口袋却鼓一点，心还是沉。",
      "第7天：今儿没给他排班，看他连着喝，我不放心。话我没再劝，班也先空着。人在家，我心里更沉。",
      "最近记录：",
      "- 第3天下午：玛妮递了话，约刘易斯到牧场私下见一面，刘易斯应了。",
      "- 第3天傍晚：刘易斯和玛妮在牧场私下见了一面。",
      "- 第3天夜里：谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。",
      "- 第5天上午：玛妮劝谢恩少喝点，谢恩没接话。",
      "- 第6天夜里：谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。",
      "- 第7天上午：玛妮这两天没给谢恩排班（看谢恩连着喝酒不放心）。",
    ].join("\n"),
    notes: "第3天傍晚约会把欲望重置为 0，同夜起连续 5 夜各 +0.06→0.30。压力按劝说+3、约会-6、夜漂 25% 推到约 40.95。心情约会+8后漂到约 56.3。谢恩 D3 夜未再买酒（金币从 20 涨到 100），酒瘾清零；D4–D7 连喝，D6 夜记「连着3天」、D7 夜「连着4天」，故 D8 早晨酒瘾=4。操心在酒瘾≥2 的夜里 +1.5，否则向 60 漂 10%→65.715。蛋：2+3+3+(3-1)+3+3，D6 下午卖掉 8 枚，再 +(3-1)+3=13。金币 D6 日终 620。自我认知无存档，按第7天笔记重建。不含第8天铁匠铺约会。",
  },
];

function applySpec(spec: CtxSpec) {
  const { state } = newWorld();
  const c = newCtx({ seed: 14, state, mind: new RuleMind(), memory: new InMemoryStore() });
  c.state.day = spec.day;
  c.state.period = "morning";
  const m = inner(c, "marnie");
  const sh = inner(c, "shane");
  m.desire = spec.desire;
  m.stress = spec.stress;
  m.mood = spec.mood;
  m.traits.worry = spec.worry;
  m.selfImage = spec.selfImage;
  sh.drinkStreak = spec.drinkStreak;
  const eggDelta = spec.eggs - qtyOf(c.state, "marnie", "egg");
  if (eggDelta !== 0) changeQty(c.state, [], "marnie", "egg", eggDelta);
  const goldDelta = spec.gold - goldOf(c.state, "marnie");
  if (goldDelta !== 0) changeQty(c.state, [], "marnie", "gold", goldDelta);
  const options = dailyIntentOptions(c, "marnie");
  const priors = weightsToProbabilities(options);
  const view = buildView(c, "marnie", spec.memory);
  return { c, options, priors, view };
}

function fmt(n: number): string {
  return n.toFixed(4);
}

const keySet = Boolean(process.env.AI_GATEWAY_API_KEY);
console.log("AI_GATEWAY_API_KEY 已设置:", keySet);
if (!keySet) {
  console.error("没有 AI_GATEWAY_API_KEY，无法做真实探测。");
  process.exitCode = 1;
  process.exit(1);
}

const client = new HttpJevClient({ timeoutMs: 45_000 });
const QUESTION = "今天你想怎么过？只能从选项里选一个。";
const WITH_REPEATS = 3;
const WITHOUT_REPEATS = 2;

type CallRec = {
  includePriors: boolean;
  repeat: number;
  ms: number;
  probabilities: Record<string, number>;
  argmax: string;
};

const report: {
  at: string;
  note: string;
  contexts: Array<{
    id: string;
    title: string;
    reconstruction: string;
    state: Record<string, number | string>;
    options: Array<{ id: string; label: string; weight: number; prior: number; oldRun?: number }>;
    calls: CallRec[];
    averages: { withPriors: Record<string, number>; withoutPriors: Record<string, number> };
  }>;
} = {
  at: new Date().toISOString(),
  note: "从 jev-14d-seed-14 重建的早晨状态调用 Jev；不是新的多日模拟。密钥未写入本文件。",
  contexts: [],
};

function mean(calls: CallRec[]): Record<string, number> {
  const acc: Record<string, number> = {};
  const n = calls.length;
  if (!n) return acc;
  for (const c of calls) {
    for (const [k, v] of Object.entries(c.probabilities)) acc[k] = (acc[k] ?? 0) + v;
  }
  for (const k of Object.keys(acc)) acc[k] = acc[k]! / n;
  return acc;
}

function printTable(opts: DecideOption[], priors: Record<string, number>, old: Record<string, number> | undefined, withP: Record<string, number>, withoutP: Record<string, number>) {
  const ids = opts.map((o) => o.id);
  const header = ["option", "weight", "prior", "Jev P(with)", "Jev P(old)", "Jev P(no-w)"];
  console.log(header.join("\t"));
  for (const id of ids) {
    const o = opts.find((x) => x.id === id)!;
    const cells = [
      id,
      o.weight.toFixed(3),
      (priors[id] ?? 0).toFixed(3),
      withP[id] !== undefined ? fmt(withP[id]!) : "-",
      old && old[id] !== undefined ? fmt(old[id]!) : "-",
      withoutP[id] !== undefined ? fmt(withoutP[id]!) : "-",
    ];
    console.log(cells.join("\t"));
  }
}

async function oneCall(options: DecideOption[], view: ReturnType<typeof buildView>, includePriors: boolean, repeat: number): Promise<CallRec> {
  const req = {
    trigger: "daily_intent" as const,
    npc: "marnie" as const,
    question: QUESTION,
    roll: 0,
    view,
    options,
  };
  const input = buildJevInput(req, { includePriors });
  const questions = questionsForOptions("daily_intent", QUESTION, options, includePriors);
  const t0 = Date.now();
  const answers = await client.decide(input, questions);
  const ms = Date.now() - t0;
  const a = answers[0];
  if (!a || a.type !== "choice") throw new Error(`预期 choice 答案，得到 ${a?.type ?? "empty"}`);
  return { includePriors, repeat, ms, probabilities: { ...a.probabilities }, argmax: a.choice };
}

for (const spec of CONTEXTS) {
  const { options, priors, view } = applySpec(spec);
  const used = {
    day: spec.day,
    desire: spec.desire,
    stress: spec.stress,
    mood: spec.mood,
    worry: spec.worry,
    drinkStreak: spec.drinkStreak,
    eggs: spec.eggs,
    gold: spec.gold,
  };
  console.log("\n======= " + spec.id + " " + spec.title + " =======");
  console.log("重建状态:", JSON.stringify(used));
  const calls: CallRec[] = [];
  for (let i = 1; i <= WITH_REPEATS; i++) {
    const rec = await oneCall(options, view, true, i);
    calls.push(rec);
    console.log(`  with-priors #${i} ${rec.ms}ms argmax=${rec.argmax} P=${JSON.stringify(rec.probabilities)}`);
  }
  for (let i = 1; i <= WITHOUT_REPEATS; i++) {
    const rec = await oneCall(options, view, false, i);
    calls.push(rec);
    console.log(`  no-weights  #${i} ${rec.ms}ms argmax=${rec.argmax} P=${JSON.stringify(rec.probabilities)}`);
  }
  const withP = mean(calls.filter((x) => x.includePriors));
  const withoutP = mean(calls.filter((x) => !x.includePriors));
  printTable(options, priors, OLD[spec.id], withP, withoutP);
  report.contexts.push({
    id: spec.id,
    title: spec.title,
    reconstruction: spec.notes,
    state: used,
    options: options.map((o) => ({ id: o.id, label: o.label, weight: o.weight, prior: priors[o.id] ?? 0, oldRun: OLD[spec.id]?.[o.id] })),
    calls,
    averages: { withPriors: withP, withoutPriors: withoutP },
  });
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 2), "utf8");
console.log("\n已写入", OUT);
console.log("探测结果: 成功");
