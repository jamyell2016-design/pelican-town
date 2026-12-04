#!/usr/bin/env -S npx tsx
import { readFileSync, writeFileSync } from "node:fs";
import type { Registries } from "./core/plugin.ts";
import { DEFAULT_PACK, Simulation } from "./simulation.ts";

const HELP = `鹈鹕镇 v2 —— 角色社交模拟与剧情生成

用法：
  pelican sim [选项]         模拟若干天并打印小镇编年史
  pelican validate [选项]    只加载并校验内容包
  pelican list <种类> [选项] 列出注册表内容：characters locations actions arcs emergent facts
                             festivals conditions effects memoryStrategies providers renderers systems
  pelican help

选项：
  --days N              模拟天数（默认 14）
  --seed N              随机种子（默认 1，相同种子结果相同）
  --pack DIR            叠加一个内容包（可重复；默认总是先加载 content/base）
  --no-base             不加载 content/base
  --plugin FILE         加载一个代码插件（可重复）
  --provider a,b        LLM provider 顺序，如 openai,ollama；template（默认）= 纯离线模板
  --format F            text（默认）| markdown | json
  --min-importance N    编年史里社交小事的最低重要度（默认取 config.yaml，基础包为 4；调低看到更多日常）
  --out FILE            写到文件而不是标准输出
  --save FILE           结束时把世界状态存成 JSON
  --load FILE           从存档继续模拟
`;

interface Args {
  cmd: string;
  positional: string[];
  flags: Record<string, string[]>;
}

function parseArgs(argv: string[]): Args {
  const [cmd = "help", ...rest] = argv;
  const positional: string[] = [];
  const flags: Record<string, string[]> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    const [key, inline] = a.slice(2).split("=", 2) as [string, string | undefined];
    const takesValue = !["no-base"].includes(key);
    const value = inline ?? (takesValue ? rest[++i] : "true");
    if (value === undefined) throw new Error(`--${key} 需要一个值`);
    (flags[key] ??= []).push(value);
  }
  return { cmd, positional, flags };
}

const last = (a: Args, k: string): string | undefined => a.flags[k]?.at(-1);

async function build(a: Args): Promise<Simulation> {
  const packs = [...(a.flags["no-base"] ? [] : [DEFAULT_PACK]), ...(a.flags.pack ?? [])];
  return Simulation.create({
    packs,
    plugins: a.flags.plugin ?? [],
    seed: Number(last(a, "seed") ?? 1),
    providers: last(a, "provider")?.split(",").map((s) => s.trim()),
    state: last(a, "load") ? JSON.parse(readFileSync(last(a, "load")!, "utf8")) : undefined,
  });
}

async function main(): Promise<void> {
  const a = parseArgs(process.argv.slice(2));
  switch (a.cmd) {
    case "sim": {
      const sim = await build(a);
      await sim.runDays(Number(last(a, "days") ?? 14));
      const minImp = last(a, "min-importance");
      const text = sim.render(last(a, "format") ?? "text", minImp !== undefined ? Number(minImp) : undefined);
      const out = last(a, "out");
      if (out) writeFileSync(out, text);
      else process.stdout.write(text);
      const save = last(a, "save");
      if (save) writeFileSync(save, JSON.stringify(sim.snapshot()));
      return;
    }
    case "validate": {
      const sim = await build(a);
      const r = sim.reg;
      console.log(`内容校验通过：${sim.packs.map((p) => p.id).join(" + ")}`);
      console.log(`  角色 ${r.characters.size} · 地点 ${r.locations.size} · 社交行动 ${r.actions.size} · 剧情弧/故事片 ${r.arcs.size} · 涌现模板 ${r.emergent.size} · 事实 ${r.facts.size} · 节日 ${r.festivals.size}`);
      return;
    }
    case "list": {
      const sim = await build(a);
      const kind = a.positional[0] as keyof Registries | undefined;
      if (!kind || !(kind in sim.reg)) throw new Error(`list 需要一个种类：${Object.keys(sim.reg).join(" ")}`);
      const registry = sim.reg[kind];
      for (const id of registry.ids()) {
        const v = registry.get(id) as { name?: string; title?: string };
        console.log(`${id.padEnd(28)} ${(v?.name ?? v?.title ?? "").padEnd(14)} [${registry.sourceOf(id)}]`);
      }
      return;
    }
    default:
      process.stdout.write(HELP);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
