/** 同场社交：同一地点的人按效用打分挑选社交行动，按结果权重结算，写记忆、编年史与"事件"（供涌现晋升）。 */
import { evalCond } from "../core/conditions.ts";
import { applyEffects } from "../core/effects.ts";
import type { EvalCtx, Sim, System } from "../core/plugin.ts";
import { renderPick } from "../core/text.ts";
import type { ActionDef, Id, Incident } from "../core/types.ts";
import { scoreUtility } from "../core/utility.ts";
import { absSlot, addMemory, chronicle, nextId } from "../core/world.ts";

interface Option {
  target: Id;
  action: ActionDef;
  weight: number;
}

const actionKey = (actor: Id, target: Id, action: Id) => `${actor}>${target}:${action}`;

export function groupsByLocation(sim: Sim): [Id, Id[]][] {
  const now = absSlot(sim);
  const groups = new Map<Id, Id[]>();
  for (const c of Object.values(sim.world.chars)) {
    if (c.claimedSlot === now) continue;
    const list = groups.get(c.location) ?? [];
    list.push(c.id);
    groups.set(c.location, list);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function socialOptions(sim: Sim, actor: Id, group: Id[], location: Id): Option[] {
  const now = absSlot(sim);
  const options: Option[] = [];
  for (const target of group) {
    if (target === actor) continue;
    for (const action of sim.reg.actions.values()) {
      const ctx: EvalCtx = { sim, b: { actor, target, self: actor }, location };
      if (!evalCond(action.requires, ctx)) continue;
      const last = sim.world.recentActions[actionKey(actor, target, action.id)];
      if (last !== undefined && action.cooldownSlots && now - last < action.cooldownSlots) continue;
      let weight = scoreUtility(action.utility, ctx);
      if (last !== undefined && now - last < sim.config.calendar.slots.length * 2) weight *= sim.config.social.repeatPenalty;
      if (weight > 0) options.push({ target, action, weight });
    }
  }
  return options;
}

export const socialSystem: System = {
  id: "social",
  order: 30,
  async onSlot(sim) {
    const cfg = sim.config.social;
    if (sim.config.calendar.slots[sim.world.clock.slot]!.social === false) return;
    for (const [location, group] of groupsByLocation(sim)) {
      if (group.length < 2) continue;
      const acted = new Set<Id>();
      const rounds = Math.min(cfg.interactionsPerGroup, group.length - 1);
      for (let i = 0; i < rounds; i++) {
        const free = group.filter((id) => !acted.has(id));
        const actor = sim.rng.weighted(free, (id) => {
          const c = sim.world.chars[id]!;
          return 0.2 + (c.traits[cfg.initiativeTrait] ?? 50) / 100 + c.mood / 200;
        });
        if (!actor) break;
        acted.add(actor);
        const options = socialOptions(sim, actor, group, location);
        const idle: Option | null = null;
        const picked = sim.rng.weighted<Option | null>([...options, idle], (o) => (o ? o.weight : cfg.idleWeight));
        if (!picked) continue;
        await perform(sim, actor, picked.target, picked.action, location, group);
      }
    }
  },
};

export async function perform(sim: Sim, actor: Id, target: Id, action: ActionDef, location: Id, group: Id[]): Promise<Incident> {
  const witnesses = group.filter((id) => id !== actor && id !== target);
  const ctx: EvalCtx = { sim, b: { actor, target, self: actor }, location, participants: [actor, target], witnesses, vars: {} };
  const outcome = sim.rng.weighted(action.outcomes, (o) => scoreUtility(o.weight, ctx)) ?? action.outcomes[0]!;
  applyEffects(outcome.effects, ctx);
  const text = renderPick(outcome.text, ctx);
  const importance = outcome.importance ?? 3;
  const valence = outcome.valence ?? 0;
  const tags = [...action.tags, ...(outcome.tags ?? [])];
  for (const [who, other] of [[actor, target], [target, actor]] as const) {
    addMemory(sim, who, { text, importance, valence, people: [other], tags, location, source: "self" });
  }
  if (importance >= sim.config.social.witnessMemoryImportance) {
    for (const w of witnesses) {
      addMemory(sim, w, { text: `看见：${text}`, importance: Math.max(1, importance - 2), valence: valence / 2, people: [actor, target], tags, location, source: "witnessed" });
    }
  }
  sim.world.recentActions[actionKey(actor, target, action.id)] = absSlot(sim);
  chronicle(sim, { kind: "social", text, importance, people: [actor, target] });
  const incident: Incident = {
    id: nextId(sim, "i"),
    day: sim.world.clock.day,
    slot: sim.world.clock.slot,
    actor,
    target,
    action: action.id,
    outcome: outcome.id,
    importance,
    valence,
    tags,
    text,
  };
  if (importance >= sim.config.social.incidentMinImportance) sim.world.incidents.push(incident);
  await sim.bus.emit("action:performed", { incident, witnesses });
  return incident;
}
