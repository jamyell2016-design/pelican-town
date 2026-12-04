/** 扩展点：注册表集合、系统（模拟流水线的一段）、插件接口，以及系统看到的模拟上下文 Sim。 */
import type { EventBus } from "./bus.ts";
import type { Registry } from "./registry.ts";
import type { Rng } from "./rng.ts";
import type {
  ActionDef, ArcDef, ArcInstance, CharacterDef, ChronicleEntry, EmergentPatternDef, FactDef, FestivalDef, Id,
  LocationDef, Memory, RelationshipPatch, SimConfig, WorldState,
} from "./types.ts";
import type { LlmProvider, LlmRouter } from "../llm/router.ts";
import type { Improviser } from "../persona/improviser.ts";

export interface EvalCtx {
  sim: Sim;
  /** 角色绑定：`$actor`、`$target`、`$self`、剧情弧角色名等 → 角色 id。 */
  b: Record<string, Id>;
  arc?: ArcInstance;
  vars?: Record<string, unknown>;
  location?: Id;
  participants?: Id[];
  witnesses?: Id[];
}

export type ConditionOp = (arg: unknown, ctx: EvalCtx) => boolean;
export type EffectOp = (arg: unknown, ctx: EvalCtx) => void;

export interface MemoryQuery {
  people?: Id[];
  tags?: string[];
}

/** 记忆策略：如何存、如何检索、何时遗忘。反思由记忆系统统一调度。 */
export interface MemoryStrategy {
  id: Id;
  add(sim: Sim, who: Id, memory: Memory): void;
  retrieve(sim: Sim, who: Id, query: MemoryQuery, k: number): Memory[];
}

export type ProviderFactory = (sim: Sim) => LlmProvider;

export interface ChronicleRenderer {
  id: Id;
  render(sim: Sim, entries: ChronicleEntry[], opts: { minImportance: number }): string;
}

/** 模拟流水线中的一段。每天：onDayStart → 每个时段 onSlot → onDayEnd；同一钩子内按 order 从小到大执行。 */
export interface System {
  id: Id;
  order: number;
  onSimStart?(sim: Sim): void | Promise<void>;
  onDayStart?(sim: Sim): void | Promise<void>;
  onSlot?(sim: Sim): void | Promise<void>;
  onDayEnd?(sim: Sim): void | Promise<void>;
}

export interface Registries {
  characters: Registry<CharacterDef>;
  locations: Registry<LocationDef>;
  actions: Registry<ActionDef>;
  arcs: Registry<ArcDef>;
  emergent: Registry<EmergentPatternDef>;
  facts: Registry<FactDef>;
  festivals: Registry<FestivalDef>;
  /** 内容包 `relationships.yaml` 里的补丁边，键为 `from>to`，在角色自带的关系之后应用。 */
  relationships: Registry<RelationshipPatch>;
  conditions: Registry<ConditionOp>;
  effects: Registry<EffectOp>;
  memoryStrategies: Registry<MemoryStrategy>;
  providers: Registry<ProviderFactory>;
  renderers: Registry<ChronicleRenderer>;
  systems: Registry<System>;
}

export interface Sim {
  world: WorldState;
  config: SimConfig;
  reg: Registries;
  bus: EventBus;
  rng: Rng;
  llm: LlmRouter;
  improviser: Improviser;
  /** 当天编年史标题后面的附注（如天气），onDayStart 里追加，每天清空。 */
  dayNotes: string[];
}

/** 插件在内容加载之前 setup，可以注册算子、策略、provider、系统、渲染器，或订阅事件。 */
export interface PluginApi {
  reg: Registries;
  bus: EventBus;
  config: SimConfig;
  source: string;
}

export interface Plugin {
  name: string;
  setup(api: PluginApi): void | Promise<void>;
}
