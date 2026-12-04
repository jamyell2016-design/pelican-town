/**
 * 组装与主循环。加载顺序：
 *   内置注册 → 读内容包清单与 config → 插件 setup → 加载内容 → 校验 → 建立 LLM 路由 → 创建/载入世界。
 * 主循环每天：day:start 事件 → 各系统 onDayStart → 每个时段（各系统 onSlot）→ 各系统 onDayEnd → day:end。
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BUILTIN_SYSTEMS, createRegistries, registerBuiltins } from "./builtins.ts";
import { EventBus } from "./core/bus.ts";
import { DEFAULT_CONFIG, deepMerge, type DeepPartial } from "./core/config.ts";
import { checkRequires, loadPackContent, readManifest, readPackConfig, type PackManifest } from "./core/content.ts";
import type { Plugin, Registries, Sim, System } from "./core/plugin.ts";
import { rngOf, type Rng } from "./core/rng.ts";
import type { SimConfig, WorldState } from "./core/types.ts";
import { validateContent } from "./core/validate.ts";
import { chronicle, createWorld, today } from "./core/world.ts";
import { LlmRouter } from "./llm/router.ts";
import { PersonaImproviser, type Improviser } from "./persona/improviser.ts";
import { festivalNow } from "./systems/schedule.ts";

export const DEFAULT_PACK = resolve(dirname(fileURLToPath(import.meta.url)), "../content/base");

export interface SimOptions {
  packs?: string[];
  plugins?: (string | Plugin)[];
  seed?: number;
  /** provider 顺序，例如 ["openai", "ollama"]；"template" 表示只用离线模板。 */
  providers?: string[];
  config?: DeepPartial<SimConfig>;
  improviser?: Improviser;
  /** 从存档继续。 */
  state?: WorldState;
}

const OFFLINE = new Set(["template", "offline", "none"]);

async function loadPlugin(p: string | Plugin): Promise<Plugin> {
  if (typeof p !== "string") return p;
  const mod = (await import(pathToFileURL(resolve(p)).href)) as { default?: Plugin; plugin?: Plugin };
  const plugin = mod.default ?? mod.plugin;
  if (!plugin?.setup) throw new Error(`插件 ${p} 没有导出 default/plugin（需要 { name, setup }）`);
  return plugin;
}

export class Simulation implements Sim {
  world!: WorldState;
  rng!: Rng;
  dayNotes: string[] = [];
  private systems: System[] = [];
  private started = false;

  private constructor(
    readonly config: SimConfig,
    readonly reg: Registries,
    readonly bus: EventBus,
    readonly llm: LlmRouter,
    readonly improviser: Improviser,
    readonly packs: PackManifest[],
  ) {}

  static async create(o: SimOptions = {}): Promise<Simulation> {
    const reg = createRegistries();
    registerBuiltins(reg);
    const packs = (o.packs?.length ? o.packs : [DEFAULT_PACK]).map(readManifest);
    checkRequires(packs);
    const config = deepMerge(DEFAULT_CONFIG, ...packs.map(readPackConfig), o.config);
    const bus = new EventBus();

    const pluginRefs: { ref: string | Plugin; source: string }[] = [
      ...packs.flatMap((p) => p.plugins.map((ref) => ({ ref, source: p.id }))),
      ...(o.plugins ?? []).map((ref) => ({ ref, source: "cli" })),
    ];
    for (const { ref, source } of pluginRefs) {
      const plugin = await loadPlugin(ref);
      await plugin.setup({ reg, bus, config, source: `${source}:${plugin.name}` });
    }

    for (const p of packs) loadPackContent(reg, p);
    const errors = validateContent(reg, config);
    if (errors.length) throw new Error(`内容校验失败（${errors.length} 处）：\n  ${errors.join("\n  ")}`);

    const sim = new Simulation(config, reg, bus, undefined as unknown as LlmRouter, o.improviser ?? new PersonaImproviser(), packs);
    const providerIds = (o.providers ?? config.llm.providers).filter((id) => !OFFLINE.has(id));
    const providers = providerIds.map((id) => reg.providers.require(id)(sim));
    (sim as { llm: LlmRouter }).llm = new LlmRouter(providers, { dailyBudget: config.llm.dailyBudget, timeoutMs: config.llm.timeoutMs });

    sim.world = o.state ? structuredClone(o.state) : createWorld(config, reg, o.seed ?? 1);
    sim.started = !!o.state;
    sim.rng = rngOf({ get rng() { return sim.world.rng; }, set rng(v: number) { sim.world.rng = v; } });
    sim.systems = reg.systems.values().sort((a, b) => a.order - b.order || BUILTIN_SYSTEMS.indexOf(a) - BUILTIN_SYSTEMS.indexOf(b));
    return sim;
  }

  async runDays(n: number): Promise<void> {
    if (!this.started) {
      this.started = true;
      for (const s of this.systems) await s.onSimStart?.(this);
      await this.bus.emit("sim:start", { day: this.world.clock.day });
    }
    for (let i = 0; i < n; i++) await this.runDay();
    await this.bus.emit("sim:end", { day: this.world.clock.day });
  }

  private async runDay(): Promise<void> {
    const w = this.world;
    w.clock.slot = 0;
    this.llm.newDay(w.clock.day);
    this.dayNotes = [];
    const header = { kind: "day" as const, text: "", importance: 10, people: [] };
    chronicle(this, header);
    const headerEntry = w.chronicle[w.chronicle.length - 1]!;
    await this.bus.emit("day:start", { day: w.clock.day, headerNotes: this.dayNotes });
    for (const s of this.systems) await s.onDayStart?.(this);
    const d = today(this);
    const festival = festivalNow(this, false);
    const year = d.year > 1 ? `第${d.year}年 ` : "";
    const notes = [festival?.name, ...this.dayNotes].filter(Boolean).join(" · ");
    headerEntry.text = `${year}${d.season.name} · 第${d.dayOfSeason}天（${d.weekday}）${notes ? " " + notes : ""}`;
    for (let slot = 0; slot < this.config.calendar.slots.length; slot++) {
      w.clock.slot = slot;
      await this.bus.emit("slot:start", { day: w.clock.day, slot });
      for (const s of this.systems) await s.onSlot?.(this);
      await this.bus.emit("slot:end", { day: w.clock.day, slot });
    }
    for (const s of this.systems) await s.onDayEnd?.(this);
    await this.bus.emit("day:end", { day: w.clock.day });
    w.clock.day += 1;
    w.clock.slot = 0;
  }

  render(format = "text", minImportance = this.config.chronicle.minImportance): string {
    return this.reg.renderers.require(format).render(this, this.world.chronicle, { minImportance });
  }

  snapshot(): WorldState {
    return structuredClone(this.world);
  }
}
