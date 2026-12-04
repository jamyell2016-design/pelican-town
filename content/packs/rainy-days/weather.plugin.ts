/**
 * 天气插件：
 * - 条件算子 `weather: rain`（或数组），任何内容（日程变体、行动、剧情弧）都能用；
 * - 天气系统：每天早上按季节掷骰，写进 world.flags.weather，并在编年史标题上标注；
 * - 避雨系统：排在日程系统之后，下雨时把待在户外的人送回住处。
 */
import type { Plugin } from "../../../src/index.ts";
import { world } from "../../../src/index.ts";

interface WeatherConfig {
  rainChance?: Record<string, number>;
  rainMood?: number;
}

const plugin: Plugin = {
  name: "weather",
  setup({ reg, config, source }) {
    const cfg = (config.plugins.weather ?? {}) as WeatherConfig;

    reg.conditions.registerUnique("weather", (arg, ctx) => {
      const now = ctx.sim.world.flags.weather ?? "sunny";
      return (Array.isArray(arg) ? arg : [arg]).includes(now);
    }, source);

    reg.systems.registerUnique("weather", {
      id: "weather",
      order: 1,
      onDayStart(sim) {
        const season = world.today(sim).season.id;
        const rain = sim.rng.next() < (cfg.rainChance?.[season] ?? 0.2);
        sim.world.flags.weather = rain ? "rain" : "sunny";
        sim.dayNotes.push(rain ? "雨" : "晴");
        if (rain) for (const id of world.charIds(sim)) world.addMood(sim, id, cfg.rainMood ?? -3);
      },
    }, source);

    reg.systems.registerUnique("rain-shelter", {
      id: "rain-shelter",
      order: 11,
      onSlot(sim) {
        if (sim.world.flags.weather !== "rain") return;
        for (const c of Object.values(sim.world.chars)) {
          const tags = sim.reg.locations.get(c.location)?.tags ?? [];
          if (tags.includes("outdoor")) c.location = sim.reg.characters.require(c.id).home;
        }
      },
    }, source);
  },
};

export default plugin;
