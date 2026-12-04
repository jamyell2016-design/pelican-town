import { submit } from "../engine.ts";
import type { ParsedAction } from "../rules.ts";
import { preflight } from "../rules.ts";
import { addRel } from "../util.ts";
import type { Ctx } from "./state.ts";
import type { NpcId } from "./types.ts";

/** 经过引擎 preflight 校验后提交一个账本动作；失败返回 false（调用方回退到 stay）。 */
export function execLedger(c: Ctx, npc: NpcId, action: ParsedAction, opts: { applyRel?: boolean; chronicle?: boolean } = {}): { ok: boolean; narration: string; error?: string } {
  if (preflight(c.state, npc, action) !== null) {
    return { ok: false, narration: "", error: preflight(c.state, npc, action) ?? "" };
  }
  const res = submit(c.state, npc, action);
  if (!res.ok) return { ok: false, narration: "", error: res.error };
  c.state = res.state;
  c.ledger.push(res.event);
  if (opts.applyRel !== false) for (const r of res.rel) addRel(c.side.relationships, r.from, r.to, r.delta);
  if (opts.chronicle !== false && action.rule !== "stay") {
    c.side.chronicle.push({ day: c.state.day, period: c.state.period, tick: c.state.tick, text: res.narration, source: "txn", actor: npc, committed: true });
  }
  return { ok: true, narration: res.narration };
}

export const giftGold = (to: NpcId, qty: number): ParsedAction => ({ id: `gift.${to}.gold`, rule: "gift", args: { target: to, item: "gold", qty } });
export const giftItem = (to: NpcId, item: string, qty = 1): ParsedAction => ({ id: `gift.${to}.${item}`, rule: "gift", args: { target: to, item, qty } });
export const goTo = (scene: string): ParsedAction => ({ id: `go.${scene}`, rule: "go", args: { scene } });
export const STAY: ParsedAction = { id: "stay", rule: "stay", args: {} };
