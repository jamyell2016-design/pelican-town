import { registerBuiltinRenderers } from "./chronicle/renderers.ts";
import { registerBuiltinConditions } from "./core/conditions.ts";
import { registerBuiltinEffects } from "./core/effects.ts";
import type { Registries } from "./core/plugin.ts";
import { Registry } from "./core/registry.ts";
import { registerBuiltinProviders } from "./llm/providers.ts";
import { directorSystem } from "./systems/director.ts";
import { emergentSystem } from "./systems/emergent.ts";
import { decaySystem, reflectionSystem, registerBuiltinMemoryStrategies } from "./systems/memory.ts";
import { calendarSystem, scheduleSystem } from "./systems/schedule.ts";
import { socialSystem } from "./systems/social.ts";

export function createRegistries(): Registries {
  return {
    characters: new Registry("characters"),
    locations: new Registry("locations"),
    actions: new Registry("actions"),
    arcs: new Registry("arcs"),
    emergent: new Registry("emergent"),
    facts: new Registry("facts"),
    festivals: new Registry("festivals"),
    relationships: new Registry("relationships"),
    conditions: new Registry("条件算子"),
    effects: new Registry("效果算子"),
    memoryStrategies: new Registry("记忆策略"),
    providers: new Registry("LLM provider"),
    renderers: new Registry("编年史渲染器"),
    systems: new Registry("系统"),
  };
}

export const BUILTIN_SYSTEMS = [calendarSystem, scheduleSystem, directorSystem, socialSystem, reflectionSystem, emergentSystem, decaySystem];

export function registerBuiltins(reg: Registries): void {
  registerBuiltinConditions(reg);
  registerBuiltinEffects(reg);
  registerBuiltinMemoryStrategies(reg);
  registerBuiltinProviders(reg);
  registerBuiltinRenderers(reg);
  for (const s of BUILTIN_SYSTEMS) reg.systems.register(s.id, s, "core");
}
