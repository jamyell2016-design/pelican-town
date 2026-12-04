import { STAMINA_CAP } from "./catalog.ts";
import type { ActorId, Delta, Item, ItemType, LedgerEvent, WorldState } from "./types.ts";
import { ACTORS } from "./types.ts";
import { deepClone, goldOf, staminaOf, stackOf, totalOf } from "./util.ts";

export class EngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineError";
  }
}

export function applyDelta(state: WorldState, d: Delta): void {
  switch (d.op) {
    case "set_scene":
      state.actors[d.actor].scene = d.to;
      break;
    case "item_qty": {
      const it = state.items[d.itemId];
      if (!it) throw new EngineError(`missing item ${d.itemId}`);
      it.qty = d.to;
      if (it.qty < 0) throw new EngineError(`negative qty ${d.itemId}`);
      if (it.qty === 0 && it.type !== "gold" && it.type !== "stamina") {
        delete state.items[d.itemId];
      }
      break;
    }
    case "item_create":
      if (state.items[d.item.id]) throw new EngineError(`duplicate item ${d.item.id}`);
      state.items[d.item.id] = deepClone(d.item);
      break;
    case "item_update": {
      const it = state.items[d.itemId];
      if (!it) throw new EngineError(`missing item ${d.itemId}`);
      it.attrs = { ...d.attrs };
      if (d.type) it.type = d.type;
      break;
    }
    case "item_remove":
      if (!state.items[d.itemId]) throw new EngineError(`missing item ${d.itemId}`);
      delete state.items[d.itemId];
      break;
    case "offer_create":
      state.offers[d.offer.id] = deepClone(d.offer);
      break;
    case "offer_remove":
      delete state.offers[d.offerId];
      break;
    case "flag":
      state.flags[d.key] = d.value;
      break;
    case "busy_set":
      state.actors[d.actor].busy = d.busy;
      break;
    case "time":
      state.day = d.day;
      state.period = d.period;
      state.tick = d.tick;
      break;
    case "week_end":
      state.weekEnded = true;
      break;
    case "id_seq":
      state.idSeq = d.to;
      break;
  }
}

export function applyDeltas(state: WorldState, deltas: Delta[]): void {
  for (const d of deltas) applyDelta(state, d);
}

export function applyEvent(state: WorldState | null, ev: LedgerEvent): WorldState {
  if (ev.type === "genesis") return deepClone(ev.state);
  if (!state) throw new EngineError("fold missing genesis");
  const next = deepClone(state);
  applyDeltas(next, ev.deltas);
  next.seq = ev.seq;
  return next;
}

export function fold(events: LedgerEvent[]): WorldState {
  let state: WorldState | null = null;
  for (const ev of events) state = applyEvent(state, ev);
  if (!state) throw new EngineError("empty log");
  return state;
}

export function assertInvariants(state: WorldState): void {
  const gold = totalOf(state, "gold");
  if (gold !== state.goldAtGenesis) {
    throw new EngineError(`gold conservation broken: ${gold} != ${state.goldAtGenesis}`);
  }
  for (const it of Object.values(state.items)) {
    if (it.qty < 0) throw new EngineError(`negative qty ${it.id}`);
    if (!ACTORS.includes(it.owner)) throw new EngineError(`bad owner ${it.owner}`);
    if ((it.type === "gold" || it.type === "stamina") && it.qty < 0) {
      throw new EngineError(`negative resource ${it.id}`);
    }
    if (it.type === "stamina" && it.qty > STAMINA_CAP) {
      throw new EngineError(`stamina above cap ${it.owner}`);
    }
  }
  for (const id of ACTORS) {
    if (!state.actors[id]) throw new EngineError(`missing actor ${id}`);
    if (stackOf(state, id, "gold") === undefined) throw new EngineError(`missing gold stack ${id}`);
    if (stackOf(state, id, "stamina") === undefined) throw new EngineError(`missing stamina stack ${id}`);
    if (staminaOf(state, id) > STAMINA_CAP) throw new EngineError(`stamina cap ${id}`);
    void goldOf; // kept for clarity
  }
}

/** Helpers to emit deltas for qty changes, creating stacks as needed. */
export function changeQty(
  state: WorldState,
  deltas: Delta[],
  owner: ActorId,
  type: ItemType,
  delta: number,
  opts?: { createdTick?: number; newId?: string },
): void {
  if (delta === 0) return;
  let stack = stackOf(state, owner, type);
  if (!stack && delta < 0) throw new EngineError(`${owner} 没有足够的${type}`);
  if (!stack) {
    const id = opts?.newId ?? allocId(state, deltas, type, owner);
    const item: Item = {
      id,
      type,
      owner,
      qty: 0,
      attrs: opts?.createdTick !== undefined ? { createdTick: opts.createdTick } : {},
    };
    deltas.push({ op: "item_create", item });
    applyDelta(state, deltas[deltas.length - 1]!);
    stack = item;
  }
  const from = stack.qty;
  const to = from + delta;
  if (to < 0) throw new EngineError(`${owner} 没有足够的${type}`);
  const d: Delta = { op: "item_qty", itemId: stack.id, from, to };
  deltas.push(d);
  applyDelta(state, d);
}

export function allocId(state: WorldState, deltas: Delta[], prefix: string, owner: ActorId): string {
  const next = state.idSeq + 1;
  const d: Delta = { op: "id_seq", to: next };
  deltas.push(d);
  applyDelta(state, d);
  return `i_${next}_${prefix}_${owner}`;
}

export function setScene(state: WorldState, deltas: Delta[], actor: ActorId, to: WorldState["actors"][ActorId]["scene"]): void {
  const from = state.actors[actor].scene;
  if (from === to) return;
  const d: Delta = { op: "set_scene", actor, from, to };
  deltas.push(d);
  applyDelta(state, d);
}

export function setBusy(state: WorldState, deltas: Delta[], actor: ActorId, busy: WorldState["actors"][ActorId]["busy"]): void {
  const d: Delta = { op: "busy_set", actor, busy };
  deltas.push(d);
  applyDelta(state, d);
}

export function updateItem(
  state: WorldState,
  deltas: Delta[],
  itemId: string,
  attrs: WorldState["items"][string]["attrs"],
  type?: WorldState["items"][string]["type"],
): void {
  const d: Delta = { op: "item_update", itemId, attrs, type };
  deltas.push(d);
  applyDelta(state, d);
}
