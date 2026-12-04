/** 条件 DSL：`{ 算子: 参数 }`。内置算子在这里注册；插件可以用 reg.conditions 追加新算子。 */
import type { ConditionOp, EvalCtx, Registries } from "./plugin.ts";
import { ref, resolveWho } from "./text.ts";
import type { Condition, NumCmp } from "./types.ts";
import { dayInfo, relGet, shareableFacts, slotId } from "./world.ts";

export function cmp(value: number, spec: NumCmp | number | undefined): boolean {
  if (spec === undefined) return true;
  if (typeof spec === "number") return value === spec;
  if (spec.gte !== undefined && !(value >= spec.gte)) return false;
  if (spec.lte !== undefined && !(value <= spec.lte)) return false;
  if (spec.gt !== undefined && !(value > spec.gt)) return false;
  if (spec.lt !== undefined && !(value < spec.lt)) return false;
  if (spec.eq !== undefined && !(value === spec.eq)) return false;
  return true;
}

export function evalCond(cond: Condition | undefined, ctx: EvalCtx): boolean {
  if (cond === undefined || cond === null) return true;
  if (Array.isArray(cond)) return cond.every((c) => evalCond(c, ctx));
  const keys = Object.keys(cond);
  if (keys.length === 0) return true;
  if (keys.length > 1) return keys.every((k) => evalCond({ [k]: (cond as Record<string, unknown>)[k] }, ctx));
  const op = keys[0]!;
  const fn = ctx.sim.reg.conditions.get(op);
  if (!fn) throw new Error(`未知的条件算子：${op}`);
  return fn((cond as Record<string, unknown>)[op], ctx);
}

type A = Record<string, unknown>;
const asList = (x: unknown): unknown[] => (Array.isArray(x) ? x : [x]);
const who1 = (ctx: EvalCtx, x: unknown) => resolveWho(ctx, x ?? "$self")[0];

export function registerBuiltinConditions(reg: Registries): void {
  const r = (id: string, fn: ConditionOp) => reg.conditions.register(id, fn, "core");

  r("all", (arg, ctx) => asList(arg).every((c) => evalCond(c as Condition, ctx)));
  r("any", (arg, ctx) => asList(arg).some((c) => evalCond(c as Condition, ctx)));
  r("not", (arg, ctx) => !evalCond(arg as Condition, ctx));
  r("chance", (arg, ctx) => ctx.sim.rng.next() < Number(arg));

  r("rel", (arg, ctx) => {
    const a = arg as A;
    const from = ref(ctx, a.from ?? "$actor");
    const to = ref(ctx, a.to ?? "$target");
    if (!from || !to) return false;
    return cmp(relGet(ctx.sim, from, to, String(a.dim)), a as NumCmp);
  });
  r("label", (arg, ctx) => {
    const a = arg as A;
    const from = ref(ctx, a.from ?? "$actor");
    const to = ref(ctx, a.to ?? "$target");
    if (!from || !to) return false;
    const labels = ctx.sim.world.rel[`${from}>${to}`]?.labels ?? [];
    return asList(a.has).some((l) => labels.includes(String(l)));
  });
  r("trait", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    return !!id && cmp(ctx.sim.world.chars[id]!.traits[String(a.name)] ?? 50, a as NumCmp);
  });
  r("mood", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    return !!id && cmp(ctx.sim.world.chars[id]!.mood, a as NumCmp);
  });
  r("tag", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    return !!id && asList(a.has).some((t) => ctx.sim.world.chars[id]!.tags.includes(String(t)));
  });
  r("goal", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    const goals = id ? ctx.sim.reg.characters.get(id)?.goals ?? [] : [];
    return asList(a.has).some((g) => goals.some((x) => x.id === g || x.tags.includes(String(g))));
  });
  r("at", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    if (!id) return false;
    const loc = ctx.sim.world.chars[id]!.location;
    if (a.location !== undefined && !asList(a.location).includes(loc)) return false;
    if (a.locationTag !== undefined) {
      const tags = ctx.sim.reg.locations.get(loc)?.tags ?? [];
      if (!asList(a.locationTag).some((t) => tags.includes(String(t)))) return false;
    }
    return true;
  });
  r("together", (arg, ctx) => {
    const ids = resolveWho(ctx, arg);
    return ids.length > 0 && ids.every((id) => ctx.sim.world.chars[id]!.location === ctx.sim.world.chars[ids[0]!]!.location);
  });
  r("slot", (arg, ctx) => asList(arg).includes(slotId(ctx.sim)));
  r("weekday", (arg, ctx) => {
    const d = dayInfo(ctx.sim.config, ctx.sim.world.clock.day);
    return asList(arg).some((w) => w === d.weekday || w === d.weekdayIdx);
  });
  r("season", (arg, ctx) => asList(arg).includes(dayInfo(ctx.sim.config, ctx.sim.world.clock.day).season.id));
  r("dayOfSeason", (arg, ctx) => cmp(dayInfo(ctx.sim.config, ctx.sim.world.clock.day).dayOfSeason, arg as NumCmp));
  r("day", (arg, ctx) => cmp(ctx.sim.world.clock.day, arg as NumCmp));
  r("flag", (arg, ctx) => {
    const a = arg as A;
    const v = ctx.sim.world.flags[String(a.key)];
    if (a.exists !== undefined) return (v !== undefined) === Boolean(a.exists);
    if (a.is !== undefined) return v === a.is;
    return typeof v === "number" ? cmp(v, a as NumCmp) : v !== undefined && v !== false;
  });
  r("knows", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    return !!id && ctx.sim.world.chars[id]!.knows.includes(String(a.fact));
  });
  r("hasNews", (arg, ctx) => {
    const a = (arg ?? {}) as A;
    const from = ref(ctx, a.from ?? "$actor");
    const to = ref(ctx, a.to ?? "$target");
    return !!from && !!to && shareableFacts(ctx.sim, from, to).length > 0;
  });
  r("remembers", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    if (!id) return false;
    const about = a.about !== undefined ? ref(ctx, a.about) : undefined;
    const within = a.withinDays !== undefined ? Number(a.withinDays) : Infinity;
    const minImp = Number(a.minImportance ?? 0);
    const tags = a.tag !== undefined ? asList(a.tag).map(String) : undefined;
    return ctx.sim.world.chars[id]!.memories.some(
      (m) =>
        ctx.sim.world.clock.day - m.day <= within &&
        m.importance >= minImp &&
        (!about || m.people.includes(about)) &&
        (!tags || tags.some((t) => m.tags.includes(t))),
    );
  });
  r("believes", (arg, ctx) => {
    const a = arg as A;
    const id = who1(ctx, a.who);
    const about = ref(ctx, a.about);
    if (!id || !about) return false;
    return ctx.sim.world.chars[id]!.beliefs.some((b) => b.about === about && cmp(b.valence, a as NumCmp));
  });
  r("arc", (arg, ctx) => {
    const a = arg as A;
    const arcs = ctx.sim.world.arcs;
    if (a.done !== undefined) return arcs.done.some((d) => d.defId === a.done && (a.ending === undefined || d.ending === a.ending));
    if (a.active !== undefined) return arcs.active.some((x) => x.defId === a.active);
    return false;
  });
  r("arcVar", (arg, ctx) => {
    const a = arg as A;
    return !!ctx.arc && cmp(ctx.arc.vars[String(a.key)] ?? 0, a as NumCmp);
  });
  r("arcChose", (arg, ctx) => {
    const a = arg as A;
    return !!ctx.arc && ctx.arc.choices.some((c) => (a.beat === undefined || c.beat === a.beat) && asList(a.choice).includes(c.choice));
  });
  r("festival", (arg, ctx) => {
    const d = dayInfo(ctx.sim.config, ctx.sim.world.clock.day);
    return ctx.sim.reg.festivals.values().some((f) => f.season === d.season.id && f.day === d.dayOfSeason && (arg === true || asList(arg).includes(f.id)));
  });
}
