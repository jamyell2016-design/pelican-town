import { ITEM_NAME, PERIOD_NAME, SHIFT_WAGE, SPOIL_PERIODS, STAMINA_CAP, nextPeriod, weekdayOf } from "./catalog.ts";
import { createGenesis } from "./genesis.ts";
import { EngineError, applyDeltas, assertInvariants, changeQty, setBusy, setScene, updateItem } from "./ledger.ts";
import { flagFridayIfNeeded, parseAction, preflight, execute, type ParsedAction } from "./rules.ts";
import type { ActorId, Delta, LedgerEvent, SceneId, WorldState } from "./types.ts";
import { PERISHABLE } from "./types.ts";
import { deepClone, qtyOf, staminaOf, totalOf } from "./util.ts";

function markReady(state: WorldState, deltas: Delta[]): string[] {
  const ready: string[] = [];
  for (const it of Object.values(state.items)) {
    if (it.type === "growing_plot" && !it.attrs.ready && state.tick >= (it.attrs.dueTick ?? Infinity)) {
      updateItem(state, deltas, it.id, { ...it.attrs, ready: true });
      ready.push(it.id);
    }
  }
  return ready;
}

export interface SubmitOk {
  ok: true;
  state: WorldState;
  event: LedgerEvent;
  narration: string;
  duration: boolean;
  rel: { from: ActorId; to: ActorId; delta: number }[];
  treat: boolean;
}

export interface SubmitErr {
  ok: false;
  state: WorldState;
  error: string;
}

export function submit(state: WorldState, actor: ActorId, action: ParsedAction | string, extra: string[] = []): SubmitOk | SubmitErr {
  const parsed = typeof action === "string" ? parseAction(action, extra) : action;
  if (parsed.rule === "wait" || parsed.rule === "status" || parsed.rule === "talk") {
    return { ok: false, state, error: "该行动不是账本事务。" };
  }
  const err = preflight(state, actor, parsed);
  if (err) return { ok: false, state, error: err };

  const draft = deepClone(state);
  try {
    const result = execute(draft, actor, parsed);
    draft.seq = state.seq + 1;
    assertInvariants(draft);
    const event: LedgerEvent = {
      type: "txn",
      seq: draft.seq,
      actor,
      rule: parsed.rule,
      actionId: parsed.id,
      args: parsed.args,
      deltas: result.deltas,
      narration: result.narration,
    };
    return {
      ok: true,
      state: draft,
      event,
      narration: result.narration,
      duration: result.duration,
      rel: result.rel ?? [],
      treat: result.treat ?? false,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, state, error: message };
  }
}

export function settleDurations(state: WorldState): { state: WorldState; event: LedgerEvent | null; narration: string } {
  const draft = deepClone(state);
  const deltas: Delta[] = [];
  const lines: string[] = [];

  for (const actor of Object.values(draft.actors)) {
    const job = actor.busy;
    if (!job) continue;
    if (job.rule === "ranch_shift") {
      const wage = Number(job.payload.wage) || SHIFT_WAGE;
      const from = (job.payload.from as ActorId) || "marnie";
      if (qtyOf(draft, from, "gold") < wage) {
        lines.push(`${actor.id}这一班结束了，可牧场金库不够发工钱，工钱没有到手。`);
      } else {
        changeQty(draft, deltas, from, "gold", -wage);
        changeQty(draft, deltas, actor.id, "gold", wage);
        lines.push(`${nameSafe(actor.id)}干完一班，从牧场金库领到了 ${wage} 金。`);
      }
    } else if (job.rule === "upgrade") {
      const toolId = String(job.payload.toolId);
      const toType = job.payload.toType as WorldState["items"][string]["type"];
      const fromType = job.payload.fromType as WorldState["items"][string]["type"];
      if (draft.items[toolId]) {
        updateItem(draft, deltas, toolId, {}, toType);
        draft.items[toolId]!.attrs = {};
        lines.push(`克林特把${itemName(fromType)}交还给${nameSafe(actor.id)}，现在是${itemName(toType)}了。`);
      }
    } else if (job.rule === "tutor") {
      lines.push(`${nameSafe(actor.id)}和佩妮的课结束了。`);
    } else if (job.rule === "rest") {
      // already minted
    }
    setBusy(draft, deltas, actor.id, null);
  }

  if (deltas.length === 0 && lines.length === 0) {
    return { state, event: null, narration: "" };
  }

  draft.seq = state.seq + 1;
  assertInvariants(draft);
  const narration = lines.join("");
  const event: LedgerEvent = { type: "settle", seq: draft.seq, kind: "duration", deltas, narration };
  return { state: draft, event, narration };
}

export function advanceTime(state: WorldState): { state: WorldState; event: Extract<LedgerEvent, { type: "settle" }>; nightSettle: boolean; weekEnd: boolean } {
  const nxt = nextPeriod(state.day, state.period);
  const draft = deepClone(state);
  const deltas: Delta[] = [];
  deltas.push({ op: "time", day: nxt.day, period: nxt.period, tick: nxt.tick });
  applyDeltas(draft, deltas);
  flagFridayIfNeeded(draft, deltas);
  if (nxt.weekEnd && nxt.period === "night") {
    // week ends after night settle; flag later
  }
  draft.seq = state.seq + 1;
  const event: LedgerEvent = {
    type: "settle",
    seq: draft.seq,
    kind: "time",
    deltas,
    narration: nxt.nightSettle
      ? `夜幕降临。春 1 年 第 ${nxt.day} 天，夜里。`
      : `时间来到春 1 年 第 ${nxt.day} 天（${weekdayOf(nxt.day)}）${PERIOD_NAME[nxt.period]}。`,
  };
  return { state: draft, event, nightSettle: nxt.nightSettle, weekEnd: nxt.weekEnd };
}

export function settleNight(state: WorldState, weekEnd: boolean): { state: WorldState; event: Extract<LedgerEvent, { type: "settle" }> } {
  const draft = deepClone(state);
  const deltas: Delta[] = [];
  const lines: string[] = [];

  // Rest: mint stamina to cap (documented faucet)
  for (const actor of Object.values(draft.actors)) {
    const cur = staminaOf(draft, actor.id);
    if (cur < STAMINA_CAP) changeQty(draft, deltas, actor.id, "stamina", STAMINA_CAP - cur);
    if (actor.busy) setBusy(draft, deltas, actor.id, null);
  }
  lines.push("夜里，镇里的人都歇下了，体力恢复到了满值。");

  // Scheduled night placement (not a choice): NPCs return to a home scene
  // so the next morning they can work or open shop without spending the period walking.
  const HOMES: Record<Exclude<ActorId, "farmer">, SceneId> = {
    pierre: "store",
    marnie: "ranch",
    shane: "ranch",
    gus: "saloon",
    clint: "forge",
    leah: "square",
    penny: "square",
    lewis: "square",
  };
  let wentHome = 0;
  for (const [id, home] of Object.entries(HOMES) as [Exclude<ActorId, "farmer">, SceneId][]) {
    if (draft.actors[id].scene !== home) {
      setScene(draft, deltas, id, home);
      wentHome += 1;
    }
  }
  if (wentHome > 0) lines.push("人们各自回到了夜里落脚的地方。");

  // Spoil
  let spoiled = 0;
  for (const it of Object.values(draft.items)) {
    if (!PERISHABLE.has(it.type)) continue;
    const created = it.attrs.createdTick ?? 0;
    if (draft.tick - created >= SPOIL_PERIODS) {
      const d: Delta = { op: "item_qty", itemId: it.id, from: it.qty, to: 0 };
      deltas.push(d);
      it.qty = 0;
      if (it.type !== "gold" && it.type !== "stamina") delete draft.items[it.id];
      spoiled += 1;
    }
  }
  if (spoiled > 0) lines.push(`有 ${spoiled} 份食物因为放得太久而腐败，从账上注销了。`);

  // Chickens: if owner has hay, each chicken at owner's custody consumes 1 hay, mints 1 egg
  const chickens = Object.values(draft.items).filter((i) => i.type === "chicken");
  const byOwner = new Map<ActorId, number>();
  for (const c of chickens) byOwner.set(c.owner, (byOwner.get(c.owner) ?? 0) + 1);
  let eggs = 0;
  for (const [owner, n] of byOwner) {
    const hay = qtyOf(draft, owner, "hay");
    const fed = Math.min(n, hay);
    if (fed <= 0) {
      lines.push(`${nameSafe(owner)}的鸡今天没有干草可吃，没有下蛋。`);
      continue;
    }
    changeQty(draft, deltas, owner, "hay", -fed);
    changeQty(draft, deltas, owner, "egg", fed, { createdTick: draft.tick });
    eggs += fed;
  }
  if (eggs > 0) lines.push(`牧场的鸡吃掉了干草，产下 ${eggs} 枚鸡蛋。`);

  // Crops become ready
  const ready = markReady(draft, deltas);
  if (ready.length > 0) lines.push(`田里有 ${ready.length} 垄作物成熟了，可以收获。`);

  if (weekEnd) {
    deltas.push({ op: "week_end" });
    draft.weekEnded = true;
    lines.push("周日的夜里到了。春天的第一周结束了。");
  }

  draft.seq = state.seq + 1;
  assertInvariants(draft);
  const event: LedgerEvent = {
    type: "settle",
    seq: draft.seq,
    kind: "night",
    deltas,
    narration: lines.join(""),
  };
  return { state: draft, event };
}

export function newWorld(): { state: WorldState; event: LedgerEvent } {
  const state = createGenesis();
  const event: LedgerEvent = { type: "genesis", seq: 0, state: deepClone(state) };
  return { state, event };
}

export function goldInvariantHolds(state: WorldState): boolean {
  return totalOf(state, "gold") === state.goldAtGenesis;
}

function nameSafe(id: ActorId): string {
  const map: Record<string, string> = {
    farmer: "农夫",
    pierre: "皮埃尔",
    marnie: "玛妮",
    shane: "谢恩",
    gus: "格斯",
    clint: "克林特",
    leah: "莉亚",
    penny: "佩妮",
    lewis: "刘易斯",
  };
  return map[id] ?? id;
}

function itemName(t: string): string {
  return (ITEM_NAME as Record<string, string>)[t] ?? t;
}

