/** 真实 Cursor SDK 冒烟：只对 1–2 个 NPC 调几次（每日意图、夜间回顾），确认 JSON 可校验、记忆文档被智能体更新。
 * 用法：pnpm sdk:smoke  （凭据由 SDK 自行读取，不传 apiKey；不会打印任何凭据） */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Cursor } from "@cursor/sdk";
import { CursorSdkMind } from "../src/npc/cursor-mind.ts";
import { MarkdownMemoryStore, initialProfile, initialRelationships } from "../src/npc/memory.ts";
import { newWorld } from "../src/engine.ts";
import { RuleMind } from "../src/npc/mind.ts";
import { buildView, newCtx, logEvent } from "../src/npc/state.ts";
import type { NpcId } from "../src/npc/types.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const model = process.env.PELICAN_MODEL ?? "grok-4.7";
const models = await Cursor.models.list();
console.log("可用模型数:", models.length, "含", model, ":", models.some((m) => m.id === model));

const memory = new MarkdownMemoryStore(path.join(ROOT, "npc-memory"));
const driven: NpcId[] = ["shane", "marnie"];
const mind = new CursorSdkMind({ memory, model, npcs: driven, maxCalls: 6, maxDecide: 3, maxReflect: 2, maxSpeak: 1, concurrency: 2, timeoutMs: 180_000, log: (l) => console.log("[call]", JSON.stringify({ ...l, raw: undefined })) });
const { state } = newWorld();
const c = newCtx({ seed: 1, state, mind, memory });
try {
  for (const id of driven) await memory.init(id, { profile: initialProfile(id), relationships: initialRelationships(id) });
  const before = Object.fromEntries(driven.map((id) => [id, memory.fingerprint(id)]));

  const view = buildView(c, "shane", await memory.summary("shane"));
  const opts = [
    { id: "routine", label: "照常过日子", consequence: "没有特别倾向", weight: 3 },
    { id: "dry_out", label: "试着少喝/今晚忍一忍", consequence: "劝说/承诺更容易成功", weight: 1 },
    { id: "drown_sorrows", label: "心里堵，想借酒浇愁", consequence: "更容易食言", weight: 1 },
    { id: "avoid_marnie", label: "躲着玛妮", consequence: "上午不去牧场", weight: 0.5 },
  ];
  const r1 = await mind.decide({ trigger: "daily_intent", npc: "shane", question: "今天你想怎么过？只能从选项里选一个。", view, options: opts, roll: 0.5 });
  console.log("shane daily_intent ->", JSON.stringify(r1));
  const r2 = await mind.decide({ trigger: "daily_intent", npc: "marnie", question: "今天你想怎么过？只能从选项里选一个。", view: buildView(c, "marnie", await memory.summary("marnie")), roll: 0.5,
    options: [{ id: "routine", label: "照常过日子", weight: 3 }, { id: "watch_over_shane", label: "多留意谢恩，必要时劝他", weight: 1 }, { id: "meet_lewis", label: "想私下见刘易斯", weight: 1 }, { id: "sell_eggs", label: "把蛋拿去卖点钱", weight: 1 }] });
  console.log("marnie daily_intent ->", JSON.stringify(r2));

  c.state = state;
  logEvent(c, "persuade_refused", ["marnie", "shane"], "玛妮劝谢恩少喝点，谢恩没接话。", { valence: -0.3 });
  logEvent(c, "promise_broken", ["shane", "marnie"], "谢恩答应过玛妮今晚不喝，还是喝了。", { valence: -0.6 });
  const r3 = await mind.reflect({ npc: "shane", day: 1, view: buildView(c, "shane", await memory.summary("shane")), dayEvents: c.today.shane });
  console.log("shane reflect ->", JSON.stringify(r3));
  console.log("记忆文档变化:", Object.fromEntries(driven.map((id) => [id, before[id] !== memory.fingerprint(id)])));
} finally {
  await mind.close();
}
console.log("stats:", JSON.stringify(mind.stats()));
void RuleMind;
