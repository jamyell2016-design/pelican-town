/** 记忆策略（可插拔）与反思系统。 */
import type { MemoryStrategy, Registries, Sim, System } from "../core/plugin.ts";
import { render } from "../core/text.ts";
import type { Id, Memory } from "../core/types.ts";
import { addMemory, charName, chronicle, nextId, relAdd } from "../core/world.ts";

const recency = (sim: Sim, m: Memory): number => Math.pow(0.5, (sim.world.clock.day - m.day) / sim.config.memory.recencyHalfLifeDays);

/** Generative Agents 式：检索分 = 时近性 + 重要度 + 相关性；超出容量时遗忘"重要度 × 时近性"最低的。 */
export const generativeStrategy: MemoryStrategy = {
  id: "generative",
  add(sim, who, memory) {
    const list = sim.world.chars[who]!.memories;
    list.push(memory);
    while (list.length > sim.config.memory.capacity) {
      let worst = 0;
      for (let i = 1; i < list.length; i++) {
        if (list[i]!.importance * recency(sim, list[i]!) < list[worst]!.importance * recency(sim, list[worst]!)) worst = i;
      }
      list.splice(worst, 1);
    }
  },
  retrieve(sim, who, query, k) {
    const scored = sim.world.chars[who]!.memories.map((m) => {
      const people = query.people?.some((p) => m.people.includes(p)) ? 1 : 0;
      const tags = query.tags?.some((t) => m.tags.includes(t)) ? 0.5 : 0;
      return { m, s: recency(sim, m) + m.importance / 10 + people + tags };
    });
    return scored.sort((a, b) => b.s - a.s || b.m.day - a.m.day).slice(0, k).map((x) => x.m);
  },
};

/** 只保留最近 N 条，检索时优先相关的最近记忆。适合不重要的配角或做对照实验。 */
export const recentStrategy: MemoryStrategy = {
  id: "recent",
  add(sim, who, memory) {
    const list = sim.world.chars[who]!.memories;
    list.push(memory);
    if (list.length > sim.config.memory.capacity) list.splice(0, list.length - sim.config.memory.capacity);
  },
  retrieve(sim, who, query, k) {
    const list = [...sim.world.chars[who]!.memories].reverse();
    const relevant = list.filter((m) => query.people?.some((p) => m.people.includes(p)) || query.tags?.some((t) => m.tags.includes(t)));
    return [...relevant, ...list.filter((m) => !relevant.includes(m))].slice(0, k);
  },
};

export function registerBuiltinMemoryStrategies(reg: Registries): void {
  reg.memoryStrategies.register(generativeStrategy.id, generativeStrategy, "core");
  reg.memoryStrategies.register(recentStrategy.id, recentStrategy, "core");
}

/** 重要度累计过阈值时反思：把最近记忆里情感最强烈的那个人归纳成一条信念，并轻微影响关系。 */
export function reflect(sim: Sim, who: Id): void {
  const c = sim.world.chars[who]!;
  const recent = c.memories.filter((m) => sim.world.clock.day - m.day <= 7 && m.source !== "reflection");
  const byPerson = new Map<Id, number>();
  for (const m of recent) for (const p of m.people) byPerson.set(p, (byPerson.get(p) ?? 0) + m.valence * m.importance);
  let best: [Id, number] | undefined;
  for (const entry of [...byPerson.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!best || Math.abs(entry[1]) > Math.abs(best[1])) best = entry;
  }
  c.importanceSinceReflect = 0;
  if (!best || Math.abs(best[1]) < 4) return;
  const [other, score] = best;
  const templates = score > 0 ? sim.config.reflection.positive : sim.config.reflection.negative;
  const valence = Math.max(-1, Math.min(1, score / 20));
  const prev = c.beliefs.find((b) => b.about === other);
  if (prev && Math.sign(prev.valence) === Math.sign(valence)) {
    prev.valence = valence;
    prev.day = sim.world.clock.day;
    return;
  }
  c.beliefs = c.beliefs.filter((b) => b.about !== other);
  const text = render(sim.rng.pick(templates), { sim, b: { self: who, other } });
  const belief = { id: nextId(sim, "b"), day: sim.world.clock.day, about: other, text, valence };
  c.beliefs.push(belief);
  relAdd(sim, who, other, "affinity", Math.sign(score) * 3);
  addMemory(sim, who, { text, importance: 6, valence, people: [other], tags: ["reflection"], location: c.location, source: "reflection" });
  c.importanceSinceReflect = 0;
  chronicle(sim, { kind: "reflection", text: `${charName(sim, who)}心想：${text}`, importance: 5, people: [who, other] });
  sim.bus.emitSync("belief:formed", { who, belief });
}

export const reflectionSystem: System = {
  id: "reflection",
  order: 40,
  onDayEnd(sim) {
    for (const c of Object.values(sim.world.chars)) {
      if (c.importanceSinceReflect >= sim.config.memory.reflectThreshold) reflect(sim, c.id);
    }
  },
};

/** 每日回归：关系向初始值缓慢回归、情绪向基线回归，清理过期的冷却记录。 */
export const decaySystem: System = {
  id: "decay",
  order: 90,
  onDayEnd(sim) {
    const dims = sim.config.relationship.dims;
    for (const e of Object.values(sim.world.rel)) {
      for (const d of dims) {
        const v = e.dims[d.id] ?? d.default;
        const base = e.baseline[d.id] ?? d.default;
        e.dims[d.id] = Math.round((v + (base - v) * d.decay) * 100) / 100;
      }
      e.today = {};
    }
    for (const c of Object.values(sim.world.chars)) {
      c.mood = Math.round((c.mood + (c.baseMood - c.mood) * sim.config.mood.decay) * 100) / 100;
    }
    const horizon = sim.config.calendar.slots.length * 7;
    const now = sim.world.clock.day * sim.config.calendar.slots.length;
    for (const [k, v] of Object.entries(sim.world.recentActions)) if (now - v > horizon) delete sim.world.recentActions[k];
    const keepDays = sim.config.emergent.windowDays * 2;
    sim.world.incidents = sim.world.incidents.filter((i) => sim.world.clock.day - i.day <= keepDays);
  },
};
