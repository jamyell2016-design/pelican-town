/** 日历与日程：节日占用、日程变体、闲逛。 */
import { evalCond } from "../core/conditions.ts";
import type { Sim, System } from "../core/plugin.ts";
import { render } from "../core/text.ts";
import type { FestivalDef } from "../core/types.ts";
import { chronicle, slotId, today } from "../core/world.ts";

export function festivalNow(sim: Sim, slotOnly = true): FestivalDef | undefined {
  const d = today(sim);
  return sim.reg.festivals
    .values()
    .find((f) => f.season === d.season.id && f.day === d.dayOfSeason && (!slotOnly || f.slot === slotId(sim)));
}

export const calendarSystem: System = {
  id: "calendar",
  order: 5,
  onSlot(sim) {
    const f = festivalNow(sim);
    if (!f) return;
    chronicle(sim, {
      kind: "festival",
      text: render(f.text ?? `今天是${f.name}，全镇的人都聚到了{loc}。`, { sim, b: {}, location: f.location }),
      importance: 8,
      people: [],
    });
  },
};

export const scheduleSystem: System = {
  id: "schedule",
  order: 10,
  onSlot(sim) {
    const slot = slotId(sim);
    const festival = festivalNow(sim);
    const publicLocs = sim.reg.locations.values().filter((l) => l.tags.includes("public")).map((l) => l.id);
    for (const c of Object.values(sim.world.chars)) {
      const def = sim.reg.characters.require(c.id);
      if (festival) {
        c.location = festival.location;
        continue;
      }
      const ctx = { sim, b: { self: c.id } };
      const variant = def.schedule.variants?.find((v) => v.slots[slot] !== undefined && evalCond(v.when, ctx));
      let loc = variant?.slots[slot] ?? def.schedule.default[slot] ?? def.home;
      if (sim.config.social.wanderSlots.includes(slot) && publicLocs.length && sim.rng.next() < (def.schedule.wander ?? 0)) {
        loc = sim.rng.pick(publicLocs);
      }
      c.location = loc;
    }
  },
};
