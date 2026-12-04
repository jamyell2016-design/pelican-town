/**
 * 涌现晋升：给自发社交事件打分（戏剧性 × 新颖度），同一对人的热度过阈值时，
 * 套用内容包里的涌现模板生成一条新剧情弧（可选 LLM 润色），加入本存档的弧库并立即开启。
 */
import type { Sim, System } from "../core/plugin.ts";
import { render } from "../core/text.ts";
import type { ArcDef, EmergentPatternDef, Id, Incident } from "../core/types.ts";
import { chronicle, today } from "../core/world.ts";
import { arcDef, castRoles, startArc } from "./director.ts";

const pairKey = (a: Id, b: Id) => [a, b].sort().join("|");

export function pairHeat(sim: Sim): Map<string, { score: number; incidents: Incident[] }> {
  const day = sim.world.clock.day;
  const window = sim.world.incidents.filter((i) => day - i.day < sim.config.emergent.windowDays);
  const seen = new Map<string, number>();
  const heat = new Map<string, { score: number; incidents: Incident[] }>();
  for (const i of window) {
    const key = pairKey(i.actor, i.target);
    const sig = `${key}:${i.action}:${i.outcome}`;
    const repeats = seen.get(sig) ?? 0;
    seen.set(sig, repeats + 1);
    const drama = (i.importance / 10) * (1 + Math.abs(i.valence));
    const entry = heat.get(key) ?? { score: 0, incidents: [] };
    entry.score += drama / (1 + repeats);
    entry.incidents.push(i);
    heat.set(key, entry);
  }
  return heat;
}

function matchPattern(sim: Sim, incidents: Incident[]): EmergentPatternDef | undefined {
  const tags = new Set(incidents.flatMap((i) => i.tags));
  let best: { p: EmergentPatternDef; n: number } | undefined;
  for (const p of sim.reg.emergent.values().sort((a, b) => a.id.localeCompare(b.id))) {
    const n = p.matchTags.filter((t) => tags.has(t)).length;
    if (n > 0 && (!best || n > best.n)) best = { p, n };
  }
  return best?.p;
}

export async function promote(sim: Sim, pattern: EmergentPatternDef, incident: Incident, score: number): Promise<ArcDef | undefined> {
  const day = sim.world.clock.day;
  const roles = { a: { fixed: incident.actor }, b: { fixed: incident.target }, ...(pattern.arc.roles ?? {}) };
  const draftDef: ArcDef = { ...structuredClone(pattern.arc), id: `emergent.${pattern.id}.${incident.actor}.${incident.target}.d${day}`, roles, origin: { incident: incident.id, pattern: pattern.id, pair: pairKey(incident.actor, incident.target), day } };
  const cast = castRoles(sim, draftDef, { a: incident.actor, b: incident.target }, 1)[0];
  if (!cast) return undefined;
  const ctx = { sim, b: cast, vars: { incident: incident.text } };
  draftDef.title = render(draftDef.title, ctx);
  for (const beat of draftDef.beats) beat.mustHappen = render(beat.mustHappen, ctx);
  const polished = await sim.improviser.draftArc(sim, { title: draftDef.title, beats: draftDef.beats.map((b) => b.mustHappen) }, incident.text);
  if (polished) {
    draftDef.title = polished.title;
    polished.beats.forEach((text, i) => (draftDef.beats[i]!.mustHappen = text));
  }
  sim.world.arcs.emergentLibrary.push(draftDef);
  sim.world.arcs.promotedThisSeason += 1;
  sim.world.arcs.pairCooldown[pairKey(incident.actor, incident.target)] = day + sim.config.emergent.pairCooldownDays;
  chronicle(sim, { kind: "emergent", text: `【涌现】${incident.text}——这件事被导演收为新的剧情弧《${draftDef.title}》`, importance: 7, people: [incident.actor, incident.target] });
  await sim.bus.emit("emergent:promoted", { def: draftDef, incident, score });
  await startArc(sim, draftDef, cast);
  return draftDef;
}

export const emergentSystem: System = {
  id: "emergent",
  order: 50,
  onDayStart(sim) {
    if (today(sim).dayOfSeason === 1) sim.world.arcs.promotedThisSeason = 0;
  },
  async onDayEnd(sim) {
    const cfg = sim.config.emergent;
    const day = sim.world.clock.day;
    if (sim.world.arcs.promotedThisSeason >= cfg.maxPerSeason) return;
    const activeMain = sim.world.arcs.active.filter((a) => arcDef(sim, a.defId).kind === "arc");
    if (activeMain.length >= sim.config.director.maxActiveArcs) return;
    const busy = new Set(activeMain.flatMap((a) => Object.values(a.bindings)));
    const ranked = [...pairHeat(sim).entries()].sort((x, y) => y[1].score - x[1].score || x[0].localeCompare(y[0]));
    for (const [key, { score, incidents }] of ranked) {
      if (score < cfg.threshold) break;
      if ((sim.world.arcs.pairCooldown[key] ?? 0) > day) continue;
      const [a, b] = key.split("|") as [Id, Id];
      if (busy.has(a) || busy.has(b)) continue;
      const incident = [...incidents].sort((x, y) => y.importance - x.importance || y.day - x.day)[0]!;
      const pattern = matchPattern(sim, [incident]) ?? matchPattern(sim, incidents);
      if (!pattern) continue;
      const seasonStart = day - today(sim).dayOfSeason + 1;
      const repeat = sim.world.arcs.emergentLibrary.some((d) => d.origin?.pattern === pattern.id && d.origin.pair === key && (d.origin.day ?? 0) >= seasonStart);
      if (repeat) continue;
      if (await promote(sim, pattern, incident, score)) return;
    }
  },
};
