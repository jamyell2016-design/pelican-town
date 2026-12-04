/**
 * 故事导演：从剧情弧/故事片库里按当前状态选角开弧，按节拍推进，把节拍契约交给人格 Agent 即兴，
 * 小选择回流为弧变量与关系变化，最后按条件判定结局。
 */
import { evalCond } from "../core/conditions.ts";
import { applyEffects } from "../core/effects.ts";
import type { EvalCtx, Sim, System } from "../core/plugin.ts";
import { render, renderPick } from "../core/text.ts";
import type { ArcDef, ArcInstance, BeatDef, ChoiceDef, EndingDef, Id } from "../core/types.ts";
import { scoreUtility } from "../core/utility.ts";
import { absSlot, addMemory, charName, chronicle, locName, nextId, recallFor, relGet, slotId } from "../core/world.ts";
import type { BeatContract, Improvisation, Line } from "../persona/improviser.ts";

export function allArcDefs(sim: Sim): ArcDef[] {
  return [...sim.reg.arcs.values(), ...sim.world.arcs.emergentLibrary];
}

export function arcDef(sim: Sim, id: Id): ArcDef {
  const def = sim.reg.arcs.get(id) ?? sim.world.arcs.emergentLibrary.find((d) => d.id === id);
  if (!def) throw new Error(`未知的剧情弧：${id}`);
  return def;
}

function inMainArc(sim: Sim): Set<Id> {
  const ids = new Set<Id>();
  for (const a of sim.world.arcs.active) if (arcDef(sim, a.defId).kind === "arc") for (const id of Object.values(a.bindings)) ids.add(id);
  return ids;
}

export function guardrailsOk(sim: Sim, def: ArcDef, b: Record<string, Id>): boolean {
  const people = [...new Set(Object.values(b))];
  for (const g of sim.config.guardrails) {
    if (!def.tags.includes(g.arcTag)) continue;
    if (g.eachParticipant && !people.every((p) => evalCond(g.eachParticipant, { sim, b: { ...b, self: p } }))) return false;
    if (g.eachPair) {
      for (const x of people) for (const y of people) {
        if (x !== y && !evalCond(g.eachPair, { sim, b: { ...b, x, y } })) return false;
      }
    }
  }
  return true;
}

/** 按声明顺序给角色槽选人：后面的槽位的 cast 条件可以引用前面已选的角色。 */
export function castRoles(sim: Sim, def: ArcDef, preset: Record<string, Id> = {}, limit = 40): Record<string, Id>[] {
  const roles = Object.entries(def.roles);
  const results: Record<string, Id>[] = [];
  const busy = def.kind === "arc" ? inMainArc(sim) : new Set<Id>();
  const everyone = Object.keys(sim.world.chars).sort();
  const go = (i: number, b: Record<string, Id>): void => {
    if (results.length >= limit) return;
    if (i === roles.length) {
      if (evalCond(def.trigger, { sim, b }) && guardrailsOk(sim, def, b)) results.push(b);
      return;
    }
    const [name, rd] = roles[i]!;
    const fixed = preset[name] ?? rd.fixed;
    for (const cand of fixed ? [fixed] : everyone) {
      if (!sim.world.chars[cand] || Object.values(b).includes(cand)) continue;
      if (!preset[name] && busy.has(cand)) continue;
      if (rd.cast && !evalCond(rd.cast, { sim, b: { ...b, [name]: cand, self: cand } })) continue;
      go(i + 1, { ...b, [name]: cand });
    }
  };
  go(0, {});
  return results;
}

function avgTension(def: ArcDef): number {
  return def.beats.reduce((s, b) => s + (b.tension ?? 2), 0) / Math.max(1, def.beats.length);
}

export function scoreCast(sim: Sim, def: ArcDef, b: Record<string, Id>): number {
  const chars = Object.values(sim.world.chars);
  const meanExposure = chars.reduce((s, c) => s + c.exposure, 0) / Math.max(1, chars.length);
  const cast = [...new Set(Object.values(b))];
  const castExposure = cast.reduce((s, id) => s + sim.world.chars[id]!.exposure, 0) / Math.max(1, cast.length);
  const fairness = (meanExposure + 1) / (castExposure + 1);
  const novelty = 1 / (1 + (sim.world.arcs.timesUsed[def.id] ?? 0));
  const recent = sim.world.tensionLog.filter((t) => sim.world.clock.day - t.day < 7).reduce((s, t) => s + t.tension, 0);
  const target = sim.config.director.weeklyTensionTarget;
  const deficit = (target - recent) / Math.max(1, target);
  const tension = deficit > 0 ? 1 + deficit * avgTension(def) / 3 : 1 / (1 + avgTension(def) / 2);
  return (def.priority ?? 1) * fairness * novelty * tension;
}

export async function startArc(sim: Sim, def: ArcDef, bindings: Record<string, Id>): Promise<ArcInstance> {
  const day = sim.world.clock.day;
  const [min, max] = def.beats[0]?.gapDays ?? [0, 1];
  const inst: ArcInstance = {
    uid: nextId(sim, "arc"),
    defId: def.id,
    bindings,
    beatIndex: 0,
    vars: { ...(def.vars ?? {}) },
    startedDay: day,
    lastProgressDay: day,
    nextEarliestDay: day + sim.rng.int(min, max),
    choices: [],
  };
  sim.world.arcs.active.push(inst);
  sim.world.arcs.lastStarted[def.id] = day;
  sim.world.arcs.timesUsed[def.id] = (sim.world.arcs.timesUsed[def.id] ?? 0) + 1;
  const cast = Object.entries(bindings).map(([role, id]) => `${charName(sim, id)}（${role}）`).join("、");
  chronicle(sim, { kind: "arc", text: `【${def.kind === "arc" ? "剧情弧" : "故事片"}开启】《${def.title}》——${cast}`, importance: 7, people: Object.values(bindings), arc: inst.uid });
  await sim.bus.emit("arc:started", { arc: inst, def });
  return inst;
}

function resolveLocation(sim: Sim, spec: string, b: Record<string, Id>): Id | undefined {
  if (spec.startsWith("home:")) {
    const id = b[spec.slice(6)];
    return id ? sim.reg.characters.get(id)?.home : undefined;
  }
  if (spec.startsWith("$")) {
    const id = b[spec.slice(1)];
    return id ? sim.world.chars[id]?.location : undefined;
  }
  return spec;
}

function buildContract(sim: Sim, def: ArcDef, beat: BeatDef, ctx: EvalCtx, chooser: Id | undefined, options: { c: ChoiceDef; p: number }[]): BeatContract {
  const participants = ctx.participants ?? [];
  const roleOf = (id: Id) => Object.entries(ctx.b).find(([, v]) => v === id)?.[0] ?? "";
  return {
    arcTitle: def.title,
    beatTitle: beat.title,
    mustHappen: render(beat.mustHappen, ctx),
    location: locName(sim, ctx.location ?? ""),
    participants: participants.map((id) => {
      const cd = sim.reg.characters.require(id);
      const others = participants.filter((o) => o !== id);
      return {
        id,
        name: cd.name,
        arcRole: roleOf(id),
        bio: cd.bio ?? "",
        tone: cd.voice.tone ?? "",
        catchphrases: cd.voice.catchphrases,
        samples: cd.voice.samples.slice(0, 5),
        mood: Math.round(sim.world.chars[id]!.mood),
        memories: recallFor(sim, id, { people: others }, 3).map((m) => m.text),
        relations: others.map((o) => `对${charName(sim, o)}：好感${Math.round(relGet(sim, id, o, "affinity"))}，信任${Math.round(relGet(sim, id, o, "trust"))}，紧张${Math.round(relGet(sim, id, o, "tension"))}`),
      };
    }),
    chooser,
    options: options.length ? options.map((o) => ({ id: o.c.id, label: render(o.c.label, ctx), p: Math.round(o.p * 100) / 100 })) : undefined,
    maxLines: sim.config.llm.maxLinesPerBeat,
  };
}

export async function playBeat(sim: Sim, inst: ArcInstance, def: ArcDef, beat: BeatDef, location: Id): Promise<void> {
  const now = absSlot(sim);
  const participants = [...new Set(beat.participants.map((r) => inst.bindings[r.replace(/^\$/, "")]!))];
  for (const id of participants) {
    sim.world.chars[id]!.location = location;
    sim.world.chars[id]!.claimedSlot = now;
  }
  const witnesses = Object.values(sim.world.chars).filter((c) => c.location === location && c.claimedSlot !== now).map((c) => c.id);
  const ctx: EvalCtx = { sim, b: { ...inst.bindings }, arc: inst, location, participants, witnesses, vars: {} };

  let chooser: Id | undefined;
  let options: { c: ChoiceDef; p: number }[] = [];
  let templateChoice: ChoiceDef | undefined;
  if (beat.choice) {
    chooser = inst.bindings[beat.choice.chooser.replace(/^\$/, "")];
    const cctx: EvalCtx = { ...ctx, b: { ...ctx.b, self: chooser! } };
    const weights = beat.choice.options.map((c) => scoreUtility(c.utility, cctx));
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    options = beat.choice.options.map((c, i) => ({ c, p: weights[i]! / total }));
    templateChoice = sim.rng.weighted(options, (o) => o.p)?.c ?? beat.choice.options[0];
  }
  const fallbackLines: Line[] = [];
  if (templateChoice?.text?.length && chooser) fallbackLines.push({ speaker: chooser, text: renderPick(templateChoice.text, ctx) });
  const fallback: Improvisation = { choice: templateChoice?.id, lines: fallbackLines, source: "template" };
  const imp = await sim.improviser.improvise(sim, buildContract(sim, def, beat, ctx, chooser, options), fallback);
  const choice = beat.choice?.options.find((o) => o.id === imp.choice) ?? templateChoice;

  applyEffects(beat.effects, ctx);
  if (choice) {
    applyEffects(choice.effects, ctx);
    inst.choices.push({ beat: beat.id, choice: choice.id, by: chooser! });
  }

  const mustHappen = render(beat.mustHappen, ctx);
  const importance = beat.importance ?? 7;
  chronicle(sim, { kind: "beat", text: `《${def.title}》· ${beat.title}：${renderPick(beat.text, ctx) || mustHappen}`, importance, people: participants, arc: inst.uid });
  for (const l of imp.lines) chronicle(sim, { kind: "line", text: l.text, importance, people: [l.speaker], arc: inst.uid, speaker: l.speaker });

  const memoText = choice && chooser ? `${mustHappen}（${charName(sim, chooser)}：${render(choice.label, ctx)}）` : mustHappen;
  for (const id of participants) {
    addMemory(sim, id, { text: memoText, importance, valence: 0, people: participants.filter((p) => p !== id), tags: [...def.tags, "arc"], location, source: "self" });
    sim.world.chars[id]!.exposure += 1;
  }
  for (const w of witnesses) {
    addMemory(sim, w, { text: `看见：${mustHappen}`, importance: 4, valence: 0, people: participants, tags: [...def.tags, "witnessed"], location, source: "witnessed" });
  }
  sim.world.tensionLog.push({ day: sim.world.clock.day, tension: beat.tension ?? 2 });

  inst.beatIndex += 1;
  inst.lastProgressDay = sim.world.clock.day;
  const next = def.beats[inst.beatIndex];
  if (next) {
    const [min, max] = next.gapDays ?? [1, 2];
    inst.nextEarliestDay = sim.world.clock.day + sim.rng.int(min, max);
  }
  await sim.bus.emit("beat:played", { arc: inst, beatId: beat.id, choice: choice?.id, lines: imp.lines });
  if (!next) await endArc(sim, inst, def);
}

const FIZZLE: EndingDef = { id: "fizzle", title: "不了了之", text: ["这件事没人再提，慢慢不了了之。"] };

export async function endArc(sim: Sim, inst: ArcInstance, def: ArcDef, forced?: EndingDef): Promise<void> {
  const participants = [...new Set(Object.values(inst.bindings))];
  const ctx: EvalCtx = { sim, b: { ...inst.bindings }, arc: inst, participants, vars: {} };
  const ending = forced ?? def.endings.find((e) => evalCond(e.when, ctx)) ?? def.endings.at(-1) ?? FIZZLE;
  applyEffects(ending.effects, ctx);
  const text = renderPick(ending.text, ctx);
  chronicle(sim, { kind: "arc", text: `【结局·${ending.title}】《${def.title}》${text}`, importance: 8, people: participants, arc: inst.uid });
  for (const id of participants) {
    addMemory(sim, id, { text: `《${def.title}》的结局：${text}`, importance: 8, valence: 0, people: participants.filter((p) => p !== id), tags: [...def.tags, "arc_end", ending.id], location: sim.world.chars[id]!.location, source: "self" });
  }
  sim.world.arcs.active = sim.world.arcs.active.filter((a) => a.uid !== inst.uid);
  const record = {
    uid: inst.uid,
    defId: def.id,
    title: def.title,
    bindings: inst.bindings,
    startedDay: inst.startedDay,
    endedDay: sim.world.clock.day,
    ending: ending.id,
    endingTitle: ending.title,
    choices: inst.choices,
    emergent: !!def.origin,
  };
  sim.world.arcs.done.push(record);
  await sim.bus.emit("arc:ended", { record });
}

/** 在某一类（主剧情弧或故事片）里按"契合 × 张力 × 曝光公平 × 新颖度"加权抽一个开启。 */
export async function planOne(sim: Sim, kind: ArcDef["kind"]): Promise<ArcInstance | undefined> {
  const day = sim.world.clock.day;
  const candidates: { def: ArcDef; b: Record<string, Id>; score: number }[] = [];
  for (const def of allArcDefs(sim)) {
    if (def.kind !== kind || def.origin) continue;
    if (sim.world.arcs.active.some((a) => a.defId === def.id)) continue;
    if (def.once && sim.world.arcs.done.some((d) => d.defId === def.id)) continue;
    const last = sim.world.arcs.lastStarted[def.id];
    if (last !== undefined && day - last < (def.cooldownDays ?? 7)) continue;
    for (const b of castRoles(sim, def)) candidates.push({ def, b, score: scoreCast(sim, def, b) });
  }
  const pick = sim.rng.weighted(candidates, (c) => c.score);
  return pick ? startArc(sim, pick.def, pick.b) : undefined;
}

export const directorSystem: System = {
  id: "director",
  order: 20,
  async onDayStart(sim) {
    const day = sim.world.clock.day;
    const cfg = sim.config.director;
    for (const inst of [...sim.world.arcs.active]) {
      const def = arcDef(sim, inst.defId);
      if (day - inst.lastProgressDay > cfg.beatTimeoutDays) await endArc(sim, inst, def, def.endings.find((e) => e.id === "fizzle") ?? FIZZLE);
    }
    const activeMain = sim.world.arcs.active.filter((a) => arcDef(sim, a.defId).kind === "arc").length;
    if (activeMain < cfg.maxActiveArcs && sim.rng.next() < cfg.newArcChancePerDay) await planOne(sim, "arc");
    for (let i = 0; i < cfg.maxStoryletsPerDay; i++) {
      if (sim.rng.next() < cfg.newArcChancePerDay) await planOne(sim, "storylet");
    }
  },
  async onSlot(sim) {
    const day = sim.world.clock.day;
    const slot = slotId(sim);
    const now = absSlot(sim);
    for (const inst of [...sim.world.arcs.active]) {
      if (inst.nextEarliestDay > day) continue;
      const def = arcDef(sim, inst.defId);
      let beat = def.beats[inst.beatIndex];
      while (beat?.skipUnless && !evalCond(beat.skipUnless, { sim, b: { ...inst.bindings }, arc: inst })) {
        inst.beatIndex += 1;
        beat = def.beats[inst.beatIndex];
      }
      if (!beat) {
        await endArc(sim, inst, def);
        continue;
      }
      if (!(beat.slots ?? sim.config.director.defaultBeatSlots).includes(slot)) continue;
      const people = beat.participants.map((r) => inst.bindings[r.replace(/^\$/, "")]);
      if (people.some((id) => !id || sim.world.chars[id]!.claimedSlot === now)) continue;
      if (!evalCond(beat.when, { sim, b: { ...inst.bindings }, arc: inst })) continue;
      const location = resolveLocation(sim, beat.location, inst.bindings);
      if (!location) continue;
      await playBeat(sim, inst, def, beat, location);
    }
  },
};
