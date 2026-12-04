/** 编年史渲染器（可插拔）：text / markdown / json。 */
import type { ChronicleRenderer, Registries, Sim } from "../core/plugin.ts";
import type { ChronicleEntry } from "../core/types.ts";
import { charName, slotName } from "../core/world.ts";

const ALWAYS = new Set(["day", "beat", "line", "arc", "emergent", "festival"]);

export function visible(entries: ChronicleEntry[], minImportance: number): ChronicleEntry[] {
  return entries.filter((e) => ALWAYS.has(e.kind) || e.importance >= minImportance);
}

export interface Summary {
  finished: { title: string; cast: string; ending: string; days: string; emergent: boolean }[];
  ongoing: { title: string; cast: string; beat: string }[];
  promoted: string[];
  relChanges: { pair: string; dim: string; from: number; to: number }[];
  exposure: { name: string; beats: number }[];
  llm: Record<string, number>;
}

export function summarize(sim: Sim): Summary {
  const castText = (b: Record<string, string>) => [...new Set(Object.values(b))].map((id) => charName(sim, id)).join("、");
  const defs = new Map([...sim.reg.arcs.values(), ...sim.world.arcs.emergentLibrary].map((d) => [d.id, d]));
  const changes: Summary["relChanges"] = [];
  for (const [key, e] of Object.entries(sim.world.rel)) {
    const [from, to] = key.split(">") as [string, string];
    for (const [dim, v] of Object.entries(e.dims)) {
      const base = e.baseline[dim] ?? 0;
      if (Math.abs(v - base) >= 1) changes.push({ pair: `${charName(sim, from)}→${charName(sim, to)}`, dim, from: base, to: v });
    }
  }
  changes.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from) || a.pair.localeCompare(b.pair));
  return {
    finished: sim.world.arcs.done.map((d) => ({ title: d.title, cast: castText(d.bindings), ending: d.endingTitle, days: d.startedDay === d.endedDay ? `第${d.startedDay}天` : `第${d.startedDay}–${d.endedDay}天`, emergent: d.emergent })),
    ongoing: sim.world.arcs.active.map((a) => {
      const def = defs.get(a.defId)!;
      return { title: def.title, cast: castText(a.bindings), beat: def.beats[a.beatIndex]?.title ?? "" };
    }),
    promoted: sim.world.arcs.emergentLibrary.map((d) => d.title),
    relChanges: changes.slice(0, 6),
    exposure: Object.values(sim.world.chars).map((c) => ({ name: charName(sim, c.id), beats: c.exposure })).sort((a, b) => b.beats - a.beats),
    llm: sim.llm.stats(),
  };
}

function dimName(sim: Sim, id: string): string {
  return sim.config.relationship.dims.find((d) => d.id === id)?.name ?? id;
}

export const textRenderer: ChronicleRenderer = {
  id: "text",
  render(sim, entries, { minImportance }) {
    const out: string[] = [];
    let lastSlot = -1;
    for (const e of visible(entries, minImportance)) {
      if (e.kind === "day") {
        out.push("", `════ ${e.text} ════`);
        lastSlot = -1;
        continue;
      }
      const slot = e.slot !== lastSlot ? slotName(sim, e.slot).padEnd(3, "　") : "　　　";
      lastSlot = e.slot;
      if (e.kind === "line") out.push(`        ${charName(sim, e.speaker ?? "")}：${e.text}`);
      else out.push(`  ${slot} ${e.text}`);
    }
    const s = summarize(sim);
    out.push("", "──── 小结 ────");
    out.push("完成的剧情：");
    for (const f of s.finished) out.push(`  ${f.emergent ? "✦" : "·"} 《${f.title}》（${f.cast}）→ ${f.ending}，${f.days}`);
    if (!s.finished.length) out.push("  （无）");
    if (s.ongoing.length) {
      out.push("进行中：");
      for (const o of s.ongoing) out.push(`  · 《${o.title}》（${o.cast}）下一拍：${o.beat}`);
    }
    if (s.promoted.length) out.push(`涌现晋升的新剧情弧：${s.promoted.map((t) => `《${t}》`).join("、")}`);
    out.push("关系变化最大的几条：");
    for (const r of s.relChanges) out.push(`  ${r.pair} ${dimName(sim, r.dim)} ${Math.round(r.from)} → ${Math.round(r.to)}`);
    out.push(`剧情曝光（参与节拍数）：${s.exposure.map((x) => `${x.name} ${x.beats}`).join("，")}`);
    if (Object.keys(s.llm).length) out.push(`LLM 调用：${Object.entries(s.llm).map(([k, v]) => `${k}×${v}`).join("，")}`);
    return out.join("\n").trimStart() + "\n";
  },
};

export const markdownRenderer: ChronicleRenderer = {
  id: "markdown",
  render(sim, entries, { minImportance }) {
    const out: string[] = ["# 鹈鹕镇编年史"];
    for (const e of visible(entries, minImportance)) {
      if (e.kind === "day") out.push("", `## ${e.text}`, "");
      else if (e.kind === "line") out.push(`  > **${charName(sim, e.speaker ?? "")}**：${e.text}`);
      else out.push(`- *${slotName(sim, e.slot)}* ${e.kind === "beat" || e.kind === "arc" ? `**${e.text}**` : e.text}`);
    }
    const s = summarize(sim);
    out.push("", "## 小结", "", "| 剧情 | 角色 | 结局 | 时间 |", "|---|---|---|---|");
    for (const f of s.finished) out.push(`| ${f.emergent ? "✦ " : ""}${f.title} | ${f.cast} | ${f.ending} | ${f.days} |`);
    return out.join("\n") + "\n";
  },
};

export const jsonRenderer: ChronicleRenderer = {
  id: "json",
  render(sim, entries, { minImportance }) {
    return JSON.stringify({ seed: sim.world.seed, days: sim.world.clock.day - 1, chronicle: visible(entries, minImportance), summary: summarize(sim) }, null, 2) + "\n";
  },
};

export function registerBuiltinRenderers(reg: Registries): void {
  for (const r of [textRenderer, markdownRenderer, jsonRenderer]) reg.renderers.register(r.id, r, "core");
}
