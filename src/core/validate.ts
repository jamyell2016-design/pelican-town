/** 内容校验：引用是否存在、算子是否注册、角色槽是否声明。加载后、开跑前执行。 */
import type { Registries } from "./plugin.ts";
import type { ArcDef, Condition, Effect, SimConfig, Utility } from "./types.ts";

const NESTED = new Set(["all", "any", "not"]);

export function validateContent(reg: Registries, config: SimConfig): string[] {
  const errors: string[] = [];
  const slots = new Set(config.calendar.slots.map((s) => s.id));
  const seasons = new Set(config.calendar.seasons.map((s) => s.id));
  const dims = new Set(config.relationship.dims.map((d) => d.id));
  const where = (kind: string, id: string) => `${kind} ${id}（来自 ${(reg as unknown as Record<string, { sourceOf(i: string): string }>)[kind]?.sourceOf(id) ?? "?"}）`;

  const cond = (c: Condition | undefined, at: string): void => {
    if (c === undefined || c === null) return;
    if (Array.isArray(c)) return c.forEach((x) => cond(x, at));
    for (const [op, arg] of Object.entries(c)) {
      if (!reg.conditions.has(op)) errors.push(`${at}：未知的条件算子 "${op}"`);
      if (NESTED.has(op)) (Array.isArray(arg) ? arg : [arg]).forEach((x) => cond(x as Condition, at));
    }
  };
  const effects = (list: Effect[] | undefined, at: string): void => {
    for (const e of list ?? []) {
      for (const [op, arg] of Object.entries(e)) {
        if (!reg.effects.has(op)) errors.push(`${at}：未知的效果算子 "${op}"`);
        if (op === "rel") {
          for (const k of Object.keys(arg as object)) {
            if (!["from", "to", "mutual"].includes(k) && !dims.has(k)) errors.push(`${at}：未知的关系维度 "${k}"`);
          }
        }
        if (op === "learn" && !reg.facts.has(String((arg as { fact?: string }).fact))) errors.push(`${at}：未知的事实 "${(arg as { fact?: string }).fact}"`);
      }
    }
  };
  const utility = (u: Utility | number | undefined, at: string): void => {
    if (typeof u !== "object" || !u) return;
    for (const t of u.terms ?? []) {
      cond(t.when, at);
      if (t.rel && !dims.has(t.rel)) errors.push(`${at}：未知的关系维度 "${t.rel}"`);
      if (t.relBack && !dims.has(t.relBack)) errors.push(`${at}：未知的关系维度 "${t.relBack}"`);
    }
  };
  const loc = (id: string, at: string) => {
    if (!reg.locations.has(id)) errors.push(`${at}：未知的地点 "${id}"`);
  };
  const char = (id: string, at: string) => {
    if (!reg.characters.has(id)) errors.push(`${at}：未知的角色 "${id}"`);
  };

  for (const c of reg.characters.values()) {
    const at = where("characters", c.id);
    loc(c.home, at);
    for (const [slot, l] of Object.entries(c.schedule.default)) {
      if (!slots.has(slot)) errors.push(`${at}：未知的时段 "${slot}"`);
      loc(l, at);
    }
    for (const v of c.schedule.variants ?? []) {
      cond(v.when, at);
      for (const l of Object.values(v.slots)) loc(l, at);
    }
    for (const to of Object.keys(c.relationships)) char(to, `${at} 的关系`);
    if (c.memoryStrategy && !reg.memoryStrategies.has(c.memoryStrategy)) errors.push(`${at}：未知的记忆策略 "${c.memoryStrategy}"`);
  }
  for (const p of reg.relationships.values()) {
    char(p.from, "relationships.yaml");
    char(p.to, "relationships.yaml");
  }
  for (const f of reg.facts.values()) [...f.about, ...f.knownBy].forEach((id) => char(id, where("facts", f.id)));
  for (const f of reg.festivals.values()) {
    const at = where("festivals", f.id);
    loc(f.location, at);
    if (!seasons.has(f.season)) errors.push(`${at}：未知的季节 "${f.season}"`);
    if (!slots.has(f.slot)) errors.push(`${at}：未知的时段 "${f.slot}"`);
  }
  for (const a of reg.actions.values()) {
    const at = where("actions", a.id);
    cond(a.requires, at);
    utility(a.utility, at);
    if (!a.outcomes.length) errors.push(`${at}：没有 outcomes`);
    for (const o of a.outcomes) {
      utility(o.weight, `${at}.${o.id}`);
      effects(o.effects, `${at}.${o.id}`);
    }
  }
  const arc = (def: Pick<ArcDef, "roles" | "beats" | "endings" | "trigger">, at: string, extraRoles: string[] = []) => {
    const roles = new Set([...Object.keys(def.roles ?? {}), ...extraRoles]);
    const role = (r: string, where: string) => {
      if (!roles.has(r.replace(/^\$/, ""))) errors.push(`${at} ${where}：未声明的角色槽 "${r}"`);
    };
    for (const [name, rd] of Object.entries(def.roles ?? {})) {
      if (rd.fixed) char(rd.fixed, `${at} 角色 ${name}`);
      cond(rd.cast, `${at} 角色 ${name}`);
    }
    cond(def.trigger, at);
    if (!def.beats.length) errors.push(`${at}：没有 beats`);
    for (const b of def.beats) {
      const bat = `${at}.${b.id}`;
      b.participants.forEach((p) => role(p, `节拍 ${b.id}`));
      if (b.location.startsWith("home:")) role(b.location.slice(5), `节拍 ${b.id} 地点`);
      else if (b.location.startsWith("$")) role(b.location, `节拍 ${b.id} 地点`);
      else loc(b.location, bat);
      (b.slots ?? []).forEach((s) => slots.has(s) || errors.push(`${bat}：未知的时段 "${s}"`));
      cond(b.when, bat);
      cond(b.skipUnless, bat);
      effects(b.effects, bat);
      if (b.choice) {
        role(b.choice.chooser, `节拍 ${b.id} 选择者`);
        for (const o of b.choice.options) {
          utility(o.utility, `${bat}.${o.id}`);
          effects(o.effects, `${bat}.${o.id}`);
        }
      }
    }
    if (!def.endings.length) errors.push(`${at}：没有 endings`);
    for (const e of def.endings) {
      cond(e.when, `${at} 结局 ${e.id}`);
      effects(e.effects, `${at} 结局 ${e.id}`);
    }
  };
  for (const a of reg.arcs.values()) arc(a, where("arcs", a.id));
  for (const p of reg.emergent.values()) arc({ ...p.arc, roles: p.arc.roles ?? {} }, where("emergent", p.id), ["a", "b"]);
  for (const g of config.guardrails) {
    cond(g.eachParticipant, `guardrail ${g.id}`);
    cond(g.eachPair, `guardrail ${g.id}`);
  }
  if (!reg.memoryStrategies.has(config.memory.strategy)) errors.push(`config.memory.strategy：未知的记忆策略 "${config.memory.strategy}"`);
  return errors;
}
