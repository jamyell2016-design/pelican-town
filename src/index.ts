/** 对插件和外部调用方公开的 API。 */
export { Simulation, DEFAULT_PACK, type SimOptions } from "./simulation.ts";
export type { Plugin, PluginApi, Sim, System, EvalCtx, ConditionOp, EffectOp, MemoryStrategy, ChronicleRenderer, Registries } from "./core/plugin.ts";
export type * from "./core/types.ts";
export type { LlmProvider, LlmRequest } from "./llm/router.ts";
export type { Improviser, BeatContract, Improvisation } from "./persona/improviser.ts";
export { evalCond, cmp } from "./core/conditions.ts";
export { applyEffects } from "./core/effects.ts";
export { render, ref, resolveWho } from "./core/text.ts";
export { scoreUtility } from "./core/utility.ts";
export * as world from "./core/world.ts";
export { startArc, castRoles } from "./systems/director.ts";
