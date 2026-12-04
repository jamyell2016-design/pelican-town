/** 效果 DSL：`{ 算子: 参数 }`。内置算子在这里注册；插件可以用 reg.effects 追加新算子。 */
import type { EffectOp, EvalCtx, Registries } from "./plugin.ts";
import { ref, render, resolveWho } from "./text.ts";
import type { Effect, Id } from "./types.ts";
import { addLabel, addMemory, addMood, charName, clamp, edge, relAdd, shareableFacts } from "./world.ts";

export function applyEffects(effects: Effect[] | undefined, ctx: EvalCtx): void {
  for (const eff of effects ?? []) {
    for (const [op, arg] of Object.entries(eff)) {
      const fn = ctx.sim.reg.effects.get(op);
      if (!fn) throw new Error(`未知的效果算子：${op}`);
      fn(arg, ctx);
    }
  }
}

type A = Record<string, unknown>;
const asList = (x: unknown): unknown[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

/** 记忆里牵涉到的人：显式 about，否则本次绑定里的所有角色（不含记忆主人）。 */
function peopleOf(ctx: EvalCtx, about: unknown, self: Id): Id[] {
  const ids = about !== undefined ? resolveWho(ctx, about) : [...new Set(Object.values(ctx.b))];
  return ids.filter((id) => id !== self && ctx.sim.world.chars[id]);
}

export function registerBuiltinEffects(reg: Registries): void {
  const r = (id: string, fn: EffectOp) => reg.effects.register(id, fn, "core");

  r("rel", (arg, ctx) => {
    const a = arg as A;
    const froms = resolveWho(ctx, a.from ?? "$actor");
    const tos = resolveWho(ctx, a.to ?? "$target");
    for (const from of froms) {
      for (const to of tos) {
        for (const dim of ctx.sim.config.relationship.dims) {
          const d = a[dim.id];
          if (typeof d !== "number") continue;
          relAdd(ctx.sim, from, to, dim.id, d);
          if (a.mutual) relAdd(ctx.sim, to, from, dim.id, d);
        }
      }
    }
  });

  r("mood", (arg, ctx) => {
    const a = arg as A;
    for (const id of resolveWho(ctx, a.who ?? "$actor")) addMood(ctx.sim, id, Number(a.delta ?? 0));
  });

  r("trait", (arg, ctx) => {
    const a = arg as A;
    for (const id of resolveWho(ctx, a.who ?? "$actor")) {
      const c = ctx.sim.world.chars[id]!;
      const name = String(a.name);
      c.traits[name] = clamp((c.traits[name] ?? 50) + Number(a.delta ?? 0), 0, 100);
    }
  });

  r("memory", (arg, ctx) => {
    const a = arg as A;
    for (const id of resolveWho(ctx, a.who ?? "participants")) {
      addMemory(ctx.sim, id, {
        text: render(String(a.text ?? ""), ctx),
        importance: Number(a.importance ?? 5),
        valence: Number(a.valence ?? 0),
        people: peopleOf(ctx, a.about, id),
        tags: asList(a.tags).map(String),
        location: ctx.location ?? ctx.sim.world.chars[id]!.location,
        source: (a.source as "self" | "witnessed" | "heard") ?? "self",
      });
    }
  });

  r("learn", (arg, ctx) => {
    const a = arg as A;
    const fact = String(a.fact);
    for (const id of resolveWho(ctx, a.who ?? "$target")) {
      const c = ctx.sim.world.chars[id]!;
      if (!c.knows.includes(fact)) c.knows.push(fact);
    }
  });

  /** 八卦：`from` 把自己知道、`to` 不知道的一件事告诉 `to`。事件文本可用 `{fact}`；没有可说的就设成 `fallback`。 */
  r("gossip", (arg, ctx) => {
    const a = arg as A;
    const from = ref(ctx, a.from ?? "$actor");
    const to = ref(ctx, a.to ?? "$target");
    if (!from || !to) return;
    const teller = ctx.sim.world.chars[from]!;
    const hearer = ctx.sim.world.chars[to]!;
    const discretion = teller.traits[String(a.discretionTrait ?? "discretion")] ?? 50;
    const fact = ctx.sim.rng.weighted(shareableFacts(ctx.sim, from, to), (f) => (f.secret ? (100 - discretion) / 100 : 1));
    ctx.vars ??= {};
    if (!fact) {
      ctx.vars.fact = String(a.fallback ?? "镇上的一些琐事");
      return;
    }
    ctx.vars.fact = fact.text;
    ctx.vars.factId = fact.id;
    hearer.knows.push(fact.id);
    const trust = edge(ctx.sim, to, from).dims.trust ?? 50;
    const sway = (fact.valence ?? 0) * 6 * (trust / 100);
    for (const subject of fact.about) {
      if (subject !== to) relAdd(ctx.sim, to, subject, "affinity", sway);
    }
    addMemory(ctx.sim, to, {
      text: `听${charName(ctx.sim, from)}说：${fact.text}`,
      importance: fact.secret ? 6 : 3,
      valence: fact.valence ?? 0,
      people: [from, ...fact.about.filter((x) => x !== to)],
      tags: ["heard", ...(fact.tags ?? [])],
      location: ctx.location ?? hearer.location,
      source: "heard",
    });
  });

  r("flag", (arg, ctx) => {
    const a = arg as A;
    const key = render(String(a.key), ctx);
    if (a.add !== undefined) ctx.sim.world.flags[key] = Number(ctx.sim.world.flags[key] ?? 0) + Number(a.add);
    else ctx.sim.world.flags[key] = (a.set as number | string | boolean) ?? true;
  });

  r("arcVar", (arg, ctx) => {
    const a = arg as A;
    if (!ctx.arc) return;
    const key = String(a.key);
    if (a.set !== undefined) ctx.arc.vars[key] = Number(a.set);
    else ctx.arc.vars[key] = (ctx.arc.vars[key] ?? 0) + Number(a.add ?? 1);
  });

  r("tag", (arg, ctx) => {
    const a = arg as A;
    for (const id of resolveWho(ctx, a.who ?? "$actor")) {
      const c = ctx.sim.world.chars[id]!;
      for (const t of asList(a.add).map(String)) if (!c.tags.includes(t)) c.tags.push(t);
      c.tags = c.tags.filter((t) => !asList(a.remove).includes(t));
    }
  });

  r("label", (arg, ctx) => {
    const a = arg as A;
    for (const from of resolveWho(ctx, a.from ?? "$actor")) {
      for (const to of resolveWho(ctx, a.to ?? "$target")) {
        const pairs: [Id, Id][] = a.mutual ? [[from, to], [to, from]] : [[from, to]];
        for (const [x, y] of pairs) {
          for (const l of asList(a.add).map(String)) addLabel(ctx.sim, x, y, l);
          const e = edge(ctx.sim, x, y);
          e.labels = e.labels.filter((l) => !asList(a.remove).includes(l));
        }
      }
    }
  });

  r("emit", (arg, ctx) => {
    const a = arg as A;
    ctx.sim.bus.emitSync("custom", { name: String(a.name), data: { ...(a.data as A | undefined), bindings: ctx.b } });
  });
}
