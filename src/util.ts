import type { ActorId, Item, ItemType, RelationshipMap, WorldState } from "./types.ts";
import { STACKABLE } from "./types.ts";
import { REL_CAP } from "./catalog.ts";

export function deepClone<T>(x: T): T {
  return structuredClone(x);
}

export function qtyOf(state: WorldState, owner: ActorId, type: ItemType): number {
  let n = 0;
  for (const it of Object.values(state.items)) {
    if (it.owner === owner && it.type === type) n += it.qty;
  }
  return n;
}

export function totalOf(state: WorldState, type: ItemType): number {
  let n = 0;
  for (const it of Object.values(state.items)) {
    if (it.type === type) n += it.qty;
  }
  return n;
}

export function goldOf(state: WorldState, owner: ActorId): number {
  return qtyOf(state, owner, "gold");
}

export function staminaOf(state: WorldState, owner: ActorId): number {
  return qtyOf(state, owner, "stamina");
}

export function stackOf(state: WorldState, owner: ActorId, type: ItemType): Item | undefined {
  return Object.values(state.items).find((i) => i.owner === owner && i.type === type);
}

export function itemsOf(state: WorldState, owner: ActorId, type?: ItemType): Item[] {
  return Object.values(state.items).filter((i) => i.owner === owner && (type === undefined || i.type === type));
}

export function hasWateringCan(state: WorldState, owner: ActorId): boolean {
  return qtyOf(state, owner, "watering_can") + qtyOf(state, owner, "watering_can_copper") > 0;
}

export function isAuthorized(state: WorldState, actor: ActorId, permit: "ranch_shift"): boolean {
  return state.authorizations.some((a) => a.actor === actor && a.permit === permit);
}

export function sameScene(state: WorldState, a: ActorId, b: ActorId): boolean {
  return state.actors[a].scene === state.actors[b].scene;
}

export function presentActors(state: WorldState, scene: WorldState["actors"][ActorId]["scene"], except?: ActorId): ActorId[] {
  return (Object.values(state.actors) as WorldState["actors"][ActorId][])
    .filter((a) => a.scene === scene && a.id !== except)
    .map((a) => a.id);
}

export function isStackable(type: ItemType): boolean {
  return STACKABLE.has(type);
}

export function relKey(from: ActorId, to: ActorId): string {
  return `${from}>${to}`;
}

export function getRel(map: RelationshipMap, from: ActorId, to: ActorId): number {
  if (from === to) return 100;
  return map[relKey(from, to)] ?? 0;
}

export function addRel(map: RelationshipMap, from: ActorId, to: ActorId, delta: number): void {
  if (from === to) return;
  const k = relKey(from, to);
  const cur = map[k] ?? 0;
  map[k] = Math.max(0, Math.min(REL_CAP, cur + delta));
}

/** Mulberry32 — deterministic, no wall clock. */
export function nextRng(seed: number): { seed: number; value: number } {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { seed: t >>> 0, value };
}

export function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}

function stable(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(stable);
  if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o).sort()) out[k] = stable(o[k]);
    return out;
  }
  return x;
}
