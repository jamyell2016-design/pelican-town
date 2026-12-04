/**
 * 内容包加载。一个内容包是一个目录：
 *
 *   pack.yaml            id / name / requires / plugins
 *   config.yaml          深度合并进 SimConfig
 *   locations.yaml       地点列表
 *   characters/*.yaml    角色卡（每个文件一个或一组）
 *   relationships.yaml   补丁边（给已有角色之间加关系，不必改角色文件）
 *   facts.yaml           事实/秘密（八卦传播的素材）
 *   actions/*.yaml       社交行动
 *   arcs/*.yaml          剧情弧（kind 默认 arc）
 *   storylets/*.yaml     故事片（kind 默认 storylet）
 *   emergent/*.yaml      涌现晋升模板
 *   festivals.yaml       节日
 *
 * 后加载的包覆盖同 id 的内容；条目写 `disabled: true` 可删除先前包里的同 id 内容。YAML 与 JSON 都支持。
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { parse } from "yaml";
import type { Registries } from "./plugin.ts";
import type { Registry } from "./registry.ts";
import type {
  ActionDef, ArcDef, CharacterDef, EmergentPatternDef, FactDef, FestivalDef, LocationDef, RelationshipPatch,
} from "./types.ts";

export interface PackManifest {
  id: string;
  name: string;
  version?: string;
  description?: string;
  requires: string[];
  plugins: string[];
  dir: string;
}

const DATA_EXT = new Set([".yaml", ".yml", ".json"]);

function readData(file: string): unknown {
  const text = readFileSync(file, "utf8");
  return extname(file) === ".json" ? JSON.parse(text) : parse(text);
}

function findFile(dir: string, name: string): string | undefined {
  for (const ext of DATA_EXT) {
    const f = join(dir, name + ext);
    if (existsSync(f)) return f;
  }
  return undefined;
}

function filesIn(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir).filter((f) => DATA_EXT.has(extname(f))).sort().map((f) => join(dir, f));
}

/** 一个文件可以是单个对象、对象数组，或 `{ <key>: [...] }`。 */
function items(data: unknown, key: string): Record<string, unknown>[] {
  if (data === null || data === undefined) return [];
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  const obj = data as Record<string, unknown>;
  if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
  return [obj];
}

export function readManifest(dir: string): PackManifest {
  const abs = resolve(dir);
  if (!existsSync(abs)) throw new Error(`内容包不存在：${dir}`);
  const file = findFile(abs, "pack");
  const m = (file ? readData(file) : {}) as Partial<PackManifest>;
  return {
    id: m.id ?? basename(abs),
    name: m.name ?? m.id ?? basename(abs),
    version: m.version,
    description: m.description,
    requires: m.requires ?? [],
    plugins: (m.plugins ?? []).map((p) => resolve(abs, p)),
    dir: abs,
  };
}

export function readPackConfig(pack: PackManifest): unknown {
  const f = findFile(pack.dir, "config");
  return f ? readData(f) : undefined;
}

function put<T>(registry: Registry<T>, raw: Record<string, unknown>, source: string, normalize: (r: Record<string, unknown>) => T): void {
  const id = String(raw.id ?? "");
  if (!id) throw new Error(`[${source}] ${registry.kind}缺少 id：${JSON.stringify(raw).slice(0, 80)}`);
  if (raw.disabled) {
    registry.remove(id);
    return;
  }
  registry.register(id, normalize(raw), source);
}

const normCharacter = (r: Record<string, unknown>): CharacterDef => {
  const voice = (r.voice ?? {}) as Partial<CharacterDef["voice"]>;
  const schedule = (r.schedule ?? {}) as Partial<CharacterDef["schedule"]>;
  return {
    ...(r as unknown as CharacterDef),
    tags: (r.tags as string[]) ?? [],
    traits: (r.traits as Record<string, number>) ?? {},
    goals: ((r.goals as CharacterDef["goals"]) ?? []).map((g) => ({ ...g, tags: g.tags ?? [] })),
    voice: { tone: voice.tone, catchphrases: voice.catchphrases ?? [], samples: voice.samples ?? [] },
    schedule: { default: schedule.default ?? {}, variants: schedule.variants ?? [], wander: schedule.wander ?? 0 },
    relationships: (r.relationships as CharacterDef["relationships"]) ?? {},
  };
};

const normArc = (kind: "arc" | "storylet") => (r: Record<string, unknown>): ArcDef => ({
  ...(r as unknown as ArcDef),
  kind: (r.kind as ArcDef["kind"]) ?? kind,
  tags: (r.tags as string[]) ?? [],
  roles: (r.roles as ArcDef["roles"]) ?? {},
  beats: (r.beats as ArcDef["beats"]) ?? [],
  endings: (r.endings as ArcDef["endings"]) ?? [],
});

export function loadPackContent(reg: Registries, pack: PackManifest): void {
  const src = pack.id;
  const d = pack.dir;
  const one = (name: string, key: string) => {
    const f = findFile(d, name);
    return f ? items(readData(f), key) : [];
  };
  const many = (sub: string, key: string) => filesIn(join(d, sub)).flatMap((f) => items(readData(f), key));

  for (const r of one("locations", "locations")) put(reg.locations, r, src, (x) => ({ tags: [], ...x }) as unknown as LocationDef);
  for (const r of many("characters", "characters")) put(reg.characters, r, src, normCharacter);
  for (const r of one("relationships", "relationships")) {
    const p = r as unknown as RelationshipPatch;
    reg.relationships.register(`${p.from}>${p.to}`, p, src);
  }
  for (const r of one("facts", "facts")) put(reg.facts, r, src, (x) => ({ about: [], knownBy: [], ...x }) as unknown as FactDef);
  for (const r of many("actions", "actions")) put(reg.actions, r, src, (x) => ({ tags: [], outcomes: [], ...x }) as unknown as ActionDef);
  for (const r of many("arcs", "arcs")) put(reg.arcs, r, src, normArc("arc"));
  for (const r of many("storylets", "storylets")) put(reg.arcs, r, src, normArc("storylet"));
  for (const r of many("emergent", "patterns")) put(reg.emergent, r, src, (x) => ({ matchTags: [], ...x }) as unknown as EmergentPatternDef);
  for (const r of one("festivals", "festivals")) put(reg.festivals, r, src, (x) => x as unknown as FestivalDef);
}

export function checkRequires(packs: PackManifest[]): void {
  const loaded = new Set<string>();
  for (const p of packs) {
    for (const r of p.requires) if (!loaded.has(r)) throw new Error(`内容包 ${p.id} 需要先加载 ${r}`);
    loaded.add(p.id);
  }
}
