/** 效用打分：社交行动、行动结果、节拍内小选择都用同一种 `Utility` 结构。 */
import { evalCond } from "./conditions.ts";
import type { EvalCtx } from "./plugin.ts";
import { ref } from "./text.ts";
import type { Utility } from "./types.ts";
import { relGet } from "./world.ts";

export function scoreUtility(u: Utility | number | undefined, ctx: EvalCtx): number {
  if (u === undefined) return 1;
  if (typeof u === "number") return u;
  let score = u.base;
  let mul = 1;
  const actor = ctx.b.self ?? ctx.b.actor;
  for (const t of u.terms ?? []) {
    if (t.when !== undefined) {
      if (!evalCond(t.when, ctx)) continue;
      if (t.add === undefined && t.mul === undefined && t.w === undefined) continue;
    }
    const who = t.who !== undefined ? ref(ctx, t.who) : actor;
    const other = t.to !== undefined ? ref(ctx, t.to) : ctx.b.target;
    const w = t.w ?? 0;
    if (t.rel && who && other) score += w * (relGet(ctx.sim, who, other, t.rel) - (t.center ?? 0));
    else if (t.relBack && who && other) score += w * (relGet(ctx.sim, other, who, t.relBack) - (t.center ?? 0));
    else if (t.trait && who) score += w * ((ctx.sim.world.chars[who]?.traits[t.trait] ?? 50) - (t.center ?? 50));
    else if (t.mood && who) score += w * ((ctx.sim.world.chars[who]?.mood ?? 50) - (t.center ?? 50));
    else if (t.goal && who) {
      const goals = ctx.sim.reg.characters.get(who)?.goals ?? [];
      if (goals.some((g) => g.id === t.goal || g.tags.includes(t.goal!))) score += t.add ?? 0;
      continue;
    }
    if (t.add !== undefined) score += t.add;
    if (t.mul !== undefined) mul *= t.mul;
  }
  return Math.max(0, score * mul);
}
