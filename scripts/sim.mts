/** pnpm sim [--seeds 1,2,3 | --seed-count 20] [--days 14] [--markdown <dir>] [--out <file>]
 *  [--real-sdk --npcs ... --days 7 --model grok-4.7]
 *  [--jev --real-sdk --seeds 14 --days 14 --out-dir sim-reports/jev-14d-seed-14]
 *  [--weights --real-sdk --seeds 14 --days 14 --out-dir sim-reports/weights-14d-seed-14]
 * 默认 RuleMind、离线、确定性。--jev 用 Jev 概率采样做决策；--weights 决策只做引擎权重抽样（不调 Jev）；
 * --real-sdk 用 Cursor SDK 写台词/回顾。
 * 不要把 --out-dir 指到已有的 sdk-7d / sdk-14d-seed-* / jev-14d-seed-14。 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderReportMd, countKinds, chronicleText } from "../src/npc/analysis.ts";
import { runSimulation, type SimResult } from "../src/npc/sim.ts";
import { CursorSdkMind } from "../src/npc/cursor-mind.ts";
import { HttpJevClient } from "../src/npc/jev-client.ts";
import { JevMind } from "../src/npc/jev-mind.ts";
import { InMemoryStore, MarkdownMemoryStore } from "../src/npc/memory.ts";
import { RuleMind, WeightedMind } from "../src/npc/mind.ts";
import { NPCS } from "../src/types.ts";
import { NAME } from "../src/npc/state.ts";
import { goldOf } from "../src/util.ts";
import type { NpcId } from "../src/npc/types.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k: string, d?: string): string | undefined => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : d; };
const flag = (k: string): boolean => process.argv.includes(`--${k}`);

const useJev = flag("jev");
const useWeights = flag("weights");
const useSdk = flag("real-sdk");
const longRun = useJev || useWeights;
const days = Number(arg("days", longRun ? "14" : useSdk ? "7" : "14"));
let seeds = (arg("seeds", "") ?? "").split(",").filter(Boolean).map(Number);
if (!seeds.length) { const n = Number(arg("seed-count", (longRun || useSdk) ? "1" : "20")); seeds = Array.from({ length: n }, (_, i) => i + ((useJev || useWeights) ? 14 : 1)); }

if (useJev || useWeights || useSdk) {
  const seed0 = seeds[0] ?? ((useJev || useWeights) ? 14 : 1);
  const defaultTag = useJev ? `jev-${days}d-seed-${seed0}` : useWeights ? `weights-${days}d-seed-${seed0}` : "sdk-7d";
  const memDir = path.resolve(arg("markdown", path.join(ROOT, "sim-reports", `${defaultTag}-memory`))!);
  const outDir = path.resolve(arg("out-dir", path.join(ROOT, "sim-reports", defaultTag))!);
  const protectedDirs = [
    "sdk-7d", "sdk-14d-seed-14", "sdk-14d-seed-10", "sdk-7d-memory", "sdk-14d-seed-14-memory", "sdk-14d-seed-10-memory",
    "jev-14d-seed-14", "jev-14d-seed-14-memory",
    "weights-14d-seed-14", "weights-14d-seed-14-memory",
  ];
  if (protectedDirs.some((d) => outDir === path.join(ROOT, "sim-reports", d) || memDir === path.join(ROOT, "sim-reports", d))) {
    throw new Error(`拒绝写入受保护的旧报告目录: ${outDir}`);
  }
  fs.mkdirSync(memDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  const callLogPath = path.join(outDir, "calls.jsonl");
  fs.writeFileSync(callLogPath, "");
  const driven = (arg("npcs", NPCS.join(",")) ?? "").split(",").filter(Boolean) as NpcId[];
  const model = arg("model", process.env.PELICAN_MODEL ?? "grok-4.7")!;
  const memory = new MarkdownMemoryStore(memDir);
  const textMind = useSdk
    ? new CursorSdkMind({
      memory, npcs: driven, model,
      maxCalls: Number(arg("max-calls", longRun ? "500" : "200")),
      maxDecide: Number(arg("max-decide", (useJev || useWeights) ? "0" : "120")),
      maxReflect: Number(arg("max-reflect", longRun ? "120" : "56")),
      maxSpeak: Number(arg("max-speak", useWeights ? "40" : useJev ? "16" : "8")),
      concurrency: Number(arg("concurrency", "2")),
      timeoutMs: Number(arg("timeout-ms", "180000")),
      log: (l) => {
        const row = { ...l, raw: l.raw?.slice(0, 200) };
        console.log("[sdk]", JSON.stringify({ npc: row.npc, trigger: row.trigger, status: row.status, durationMs: row.durationMs, fellBack: row.fellBack, memoryChanged: row.memoryChanged, error: row.error }));
        fs.appendFileSync(callLogPath, JSON.stringify({ channel: "sdk", ...row }) + "\n");
      },
    })
    : new RuleMind();
  const jevLogPath = path.join(outDir, "jev-calls.jsonl");
  if (useJev) fs.writeFileSync(jevLogPath, "");
  const mind = useJev
    ? new JevMind({
      client: new HttpJevClient({ timeoutMs: Number(arg("jev-timeout-ms", "30000")) }),
      textMind,
      timeoutMs: Number(arg("jev-timeout-ms", "30000")),
      log: (l) => {
        console.log("[jev]", JSON.stringify({ npc: l.npc, trigger: l.trigger, status: l.status, durationMs: l.durationMs, fellBack: l.fellBack, error: l.error }));
        fs.appendFileSync(jevLogPath, JSON.stringify(l) + "\n");
      },
    })
    : useWeights
      ? new WeightedMind({ textMind })
      : textMind;

  const memSizes = (day: number) => {
    const out: Record<string, { bytes: number; files: Record<string, number> }> = {};
    for (const id of driven) {
      const dir = path.join(memDir, id);
      const files: Record<string, number> = {};
      let bytes = 0;
      if (fs.existsSync(dir)) {
        for (const f of fs.readdirSync(dir)) {
          const n = fs.statSync(path.join(dir, f)).size;
          files[f] = n;
          bytes += n;
        }
      }
      out[id] = { bytes, files };
    }
    const snap = { day, at: new Date().toISOString(), totalBytes: Object.values(out).reduce((s, x) => s + x.bytes, 0), npcs: out };
    fs.writeFileSync(path.join(outDir, `memory-sizes-day${day}.json`), JSON.stringify(snap, null, 2));
    return snap;
  };

  const t0 = Date.now();
  const checkpoint = (day: number, note: string, extra?: Record<string, unknown>) => {
    const sizes = memSizes(day);
    const partial = {
      note, day, model, driven, seed: seeds[0], wallMsSoFar: Date.now() - t0,
      mindStats: mind.stats(),
      callCount: mind.calls.length,
      memory: sizes,
      ...extra,
    };
    fs.writeFileSync(path.join(outDir, `checkpoint-day${day}.json`), JSON.stringify(partial, null, 2));
    console.log(`[checkpoint] day ${day}: calls=${mind.calls.length} memBytes=${sizes.totalBytes} ${note}`);
  };

  let r: SimResult | undefined;
  try {
    r = await runSimulation({
      seed: seeds[0]!, days, mode: "social", mind, memory, speakBudget: Number(arg("max-speak", useWeights ? "40" : useJev ? "16" : "8")),
      onDay: (day, c) => {
        try {
          const kinds = countKinds(c.social.events);
          fs.writeFileSync(path.join(outDir, `events-through-day${day}.json`), JSON.stringify({
            day, kinds, events: c.social.events, intentLog: c.social.intentLog,
            gold: Object.fromEntries(NPCS.map((id) => [id, goldOf(c.state, id)])),
          }, null, 2));
          fs.writeFileSync(path.join(outDir, `intent-log-day${day}.json`), JSON.stringify(c.social.intentLog, null, 2));
          fs.writeFileSync(path.join(outDir, `kinds-day${day}.json`), JSON.stringify(kinds, null, 2));
          checkpoint(day, "day finished", { kinds, lastIntents: c.social.intentLog.filter((x) => x.day === day) });
        } catch (err) {
          console.error("checkpoint write failed", err);
        }
      },
    });
  } catch (e) {
    const err = e instanceof Error ? `${e.name}: ${e.message}\n${e.stack}` : String(e);
    fs.writeFileSync(path.join(outDir, "crash.txt"), err);
    checkpoint(0, `crashed: ${err.slice(0, 400)}`);
    console.error("真实 SDK 模拟中途失败，已保留调用日志和检查点。", err);
    process.exitCode = 1;
  }

  const wall = Date.now() - t0;
  if (r) {
    const decideLabel = useJev ? "Jev 概率采样" : useWeights ? "引擎权重抽样（RuleMind）" : "Cursor SDK";
    console.log(`\n模拟完成：${days} 天，决策=${decideLabel}，台词/回顾=${useSdk ? model : "RuleMind"}，驱动 NPC=${driven.join(",")}，用时 ${(wall / 1000).toFixed(1)}s，金币守恒=${r.goldConserved}`);
    console.log("mind stats:", JSON.stringify(r.mindStats));
    console.log("事件计数:", JSON.stringify(countKinds(r.social!.events)));
    console.log("\n意图选择（全部）：");
    for (const it of r.social!.intentLog) console.log(`  D${it.day} ${it.npc}: ${it.id}｜${it.reason}｜${it.source}`);

    let rule: SimResult | undefined;
    try {
      rule = await runSimulation({ seed: seeds[0]!, days, mode: "social" });
    } catch (e) {
      console.error("规则版对照失败", e);
    }

    const reportHead = useJev
      ? `# Jev 决策 + ${useSdk ? "Cursor SDK 台词/回顾" : "规则台词/回顾"}\n\n决策模型 typesafe-ai/jev（只用概率采样，不用 argmax）。失败回退 RuleMind。\n\n`
      : useWeights
        ? `# 引擎权重抽样决策 + ${useSdk ? "Cursor SDK 台词/回顾" : "规则台词/回顾"}\n\n每日意图及其他带引擎权重的决策只做加权抽样，不调用 Jev。\n\n`
        : "";
    const report = reportHead + renderSdkReport({ days, seed: seeds[0]!, model: useJev ? `jev + ${useSdk ? model : "RuleMind"}` : useWeights ? `weights + ${useSdk ? model : "RuleMind"}` : model, driven, wall, sdk: r, rule, memDir, callsPath: callLogPath });
    const out = path.join(outDir, "report.md");
    fs.writeFileSync(out, report);
    fs.writeFileSync(path.join(outDir, "sdk-result-meta.json"), JSON.stringify({
      goldConserved: r.goldConserved, mindStats: r.mindStats, kinds: countKinds(r.social!.events),
      intents: r.social!.intentLog, snaps: r.snaps, wall,
    }, null, 2));
    console.log(`\n（完整报告写入 ${out}）`);
  }
} else {
  const mdDir = arg("markdown");
  const social = [], legacy = [];
  for (const seed of seeds) {
    const memory = mdDir && seed === seeds[0] ? new MarkdownMemoryStore(path.resolve(mdDir)) : new InMemoryStore();
    social.push(await runSimulation({ seed, days, mode: "social", memory }));
    legacy.push(await runSimulation({ seed, days, mode: "legacy" }));
  }
  const md = renderReportMd({ days, social, legacy });
  const out = path.resolve(arg("out", path.join(ROOT, "sim-reports", "sim-report.md"))!);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, md);
  console.log(md.split("\n").slice(0, 80).join("\n"));
  console.log(`\n（完整报告写入 ${out}）`);
}

function renderSdkReport(opts: {
  days: number; seed: number; model: string; driven: NpcId[]; wall: number;
  sdk: SimResult; rule?: SimResult; memDir: string; callsPath: string;
}): string {
  const { days, seed, model, driven, wall, sdk, rule, memDir } = opts;
  const kinds = countKinds(sdk.social!.events);
  const raw = (sdk.mindStats ?? {}) as Record<string, unknown>;
  const text = (raw.text ?? raw) as { calls?: number; byStatus?: Record<string, number>; totalMs?: number; avgMs?: number; tokens?: number; memoryChangedRuns?: number; used?: { total?: number; decide?: number; reflect?: number; speak?: number } };
  const jev = raw.fallbacks !== undefined ? raw as { calls: number; byStatus: Record<string, number>; totalMs: number; fallbacks: number } : undefined;
  const lines: string[] = [];
  lines.push(`# 真实模拟（${days} 天 × ${driven.length} 个 NPC，模型 ${model}）`);
  lines.push("");
  lines.push(`- 种子 ${seed}；墙钟 ${(wall / 1000).toFixed(1)} 秒；金币守恒=${sdk.goldConserved}`);
  if (jev) {
    lines.push(`- Jev 决策调用 ${jev.calls} 次；状态 ${JSON.stringify(jev.byStatus)}；回退 ${jev.fallbacks} 次；耗时 ${(jev.totalMs / 1000).toFixed(1)} 秒`);
    lines.push(`- 台词/回顾（Cursor SDK 或规则）：调用 ${text.calls ?? 0} 次（reflect ${text.used?.reflect ?? 0}，speak ${text.used?.speak ?? 0}）；状态 ${JSON.stringify(text.byStatus ?? {})}；改写记忆 ${text.memoryChangedRuns ?? 0} 次`);
  } else {
    lines.push(`- 调用 ${text.calls ?? 0} 次（decide ${text.used?.decide ?? 0}，reflect ${text.used?.reflect ?? 0}，speak ${text.used?.speak ?? 0}）`);
    lines.push(`- 状态：${JSON.stringify(text.byStatus ?? {})}；回退 ${(text.calls ?? 0) - (text.byStatus?.ok ?? 0)} 次；夜间回顾改写记忆 ${text.memoryChangedRuns ?? 0} 次`);
    lines.push(`- 调用总耗时 ${((text.totalMs ?? 0) / 1000).toFixed(1)} 秒，平均 ${text.avgMs ?? 0} ms；SDK token 累计 ${text.tokens ?? 0}（含重复读入的上下文，不等于账单）`);
  }
  lines.push(`- 记忆目录：\`${memDir}\``);
  lines.push("");
  lines.push("## 事件计数");
  lines.push("```");
  lines.push(JSON.stringify(kinds, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("## 每日意图");
  for (const it of sdk.social!.intentLog) {
    lines.push(`- D${it.day} ${NAME(it.npc)}：\`${it.id}\`（${it.source}）${it.reason ? " — " + it.reason : ""}`);
  }
  if (rule) {
    lines.push("");
    lines.push("## 与规则版同一种子对照");
    const rk = countKinds(rule.social!.events);
    const keys = [...new Set([...Object.keys(kinds), ...Object.keys(rk)])].sort();
    lines.push("| 事件 | SDK | 规则 | 差 |");
    lines.push("|---|---:|---:|---:|");
    for (const k of keys) {
      const a = kinds[k] ?? 0, b = rk[k] ?? 0;
      lines.push(`| ${k} | ${a} | ${b} | ${a - b} |`);
    }
    lines.push("");
    lines.push("意图差异（同一天同一人）：");
    const ri = new Map(rule.social!.intentLog.map((x) => [`${x.day}:${x.npc}`, x]));
    let same = 0, diff = 0;
    for (const it of sdk.social!.intentLog) {
      const o = ri.get(`${it.day}:${it.npc}`);
      if (!o) continue;
      if (o.id === it.id) same++;
      else {
        diff++;
        lines.push(`- D${it.day} ${NAME(it.npc)}：规则 \`${o.id}\`，SDK \`${it.id}\`（${it.reason}）`);
      }
    }
    lines.push(`合计：相同 ${same}，不同 ${diff}。引擎随机流与模型独立；差异应主要来自意图选择及因此改变的分支，而不是模型改写了违约/还款结果。`);
  }
  lines.push("");
  lines.push("## 大事记（不含溜达）");
  lines.push(chronicleText(sdk.social!.events.filter((e) => e.kind !== "wander")));
  lines.push("");
  lines.push("## 记忆文档体积");
  for (const id of driven) {
    const dir = path.join(memDir, id);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).map((f) => `${f} ${fs.statSync(path.join(dir, f)).size}B`);
    lines.push(`- ${NAME(id)}：${files.join("，")}`);
  }
  lines.push("");
  return lines.join("\n");
}
