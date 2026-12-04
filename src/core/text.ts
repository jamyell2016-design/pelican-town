import type { EvalCtx } from "./plugin.ts";
import type { Id } from "./types.ts";
import { charName, locName } from "./world.ts";

/** `$角色` → 绑定的角色 id；其他字符串原样当作 id。 */
export function ref(ctx: EvalCtx, x: unknown): Id | undefined {
  if (typeof x !== "string") return undefined;
  if (x.startsWith("$")) return ctx.b[x.slice(1)];
  return x;
}

/** 效果/条件里的 `who`：`$角色`、id、数组，或 participants / witnesses / everyone。 */
export function resolveWho(ctx: EvalCtx, x: unknown): Id[] {
  if (Array.isArray(x)) return x.flatMap((v) => resolveWho(ctx, v));
  if (x === "participants") return ctx.participants ?? [];
  if (x === "witnesses") return ctx.witnesses ?? [];
  if (x === "everyone") return Object.keys(ctx.sim.world.chars);
  const id = ref(ctx, x);
  return id && ctx.sim.world.chars[id] ? [id] : [];
}

/**
 * 模板渲染：
 * - `{角色}` → 绑定角色的名字（`{actor}`、`{target}`、`{drinker}`……）
 * - `{角色.phrase}` → 该角色随机一句口头禅
 * - `{loc}` → 当前地点名
 * - 其他 `{键}` → ctx.vars 里的值
 */
export function render(template: string, ctx: EvalCtx): string {
  return template.replace(/\{([a-zA-Z_][\w]*)(?:\.(\w+))?\}/g, (whole, key: string, sub: string | undefined) => {
    if (key === "loc") return ctx.location ? locName(ctx.sim, ctx.location) : whole;
    const id = ctx.b[key];
    if (id) {
      if (sub === "phrase") {
        const phrases = ctx.sim.reg.characters.get(id)?.voice.catchphrases ?? [];
        return phrases.length ? ctx.sim.rng.pick(phrases) : "";
      }
      return ctx.sim.world.chars[id] ? charName(ctx.sim, id) : locName(ctx.sim, id);
    }
    const v = ctx.vars?.[key];
    if (v !== undefined && v !== null) return String(v);
    return whole;
  });
}

export function renderPick(templates: string[] | undefined, ctx: EvalCtx): string {
  if (!templates || templates.length === 0) return "";
  return render(ctx.sim.rng.pick(templates), ctx);
}
