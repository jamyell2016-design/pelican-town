import { ACTOR_NAME, SCENE_NAME } from "./catalog.ts";
import { talkTo } from "./dialogue.ts";
import { advanceTime, newWorld, settleDurations, settleNight, submit } from "./engine.ts";
import { createGenesis, initialSide } from "./genesis.ts";
import { assertInvariants, fold } from "./ledger.ts";
import { INTRO, formatActions, formatStatus, publicStatus, recap, renderHuman } from "./narrate.ts";
import { NPC_ORDER, chooseNpcAction } from "./policy.ts";
import { candidateActions, parseAction, preflight, toLegalAction } from "./rules.ts";
import type { SaveBundle } from "./bundle.ts";
import type { CommandResult, LegalAction, LedgerEvent, SideState, WorldState } from "./types.ts";
import { SCENES } from "./types.ts";
import { addRel, presentActors } from "./util.ts";

export { INTRO, formatActions, formatStatus, publicStatus, recap, renderHuman };
export function listPlayerActions(state: WorldState): LegalAction[] {
  const actions: LegalAction[] = [];
  const seen = new Set<string>();
  const push = (a: LegalAction) => {
    const key = a.id + JSON.stringify(a.args ?? {});
    if (seen.has(key)) return;
    seen.add(key);
    actions.push(a);
  };

  push({ id: "status", rule: "status", label: "查看现状", kind: "status" });

  if (state.weekEnded) return actions;

  push({ id: "wait", rule: "wait", label: "等待，进入下个时段（镇上的人会行动）", kind: "wait" });

  const scene = state.actors.farmer.scene;
  for (const s of SCENES) {
    if (s !== scene) {
      push({ id: `go.${s}`, rule: "go", label: `前往${SCENE_NAME[s]}`, kind: "move", args: { scene: s } });
    }
  }

  for (const id of presentActors(state, scene, "farmer")) {
    push({ id: `talk.${id}`, rule: "talk", label: `和${ACTOR_NAME[id]}说话`, kind: "talk", args: { target: id } });
  }

  for (const cand of candidateActions(state, "farmer")) {
    if (cand.rule === "stay") continue;
    if (preflight(state, "farmer", cand) !== null) continue;
    push(toLegalAction(cand, state, "farmer"));
  }
  return actions;
}

function result(ok: boolean, state: WorldState, side: SideState, narration: string, events: CommandResult["events"], error?: string): CommandResult {
  return {
    ok,
    status: publicStatus(state, side),
    narration,
    actions: listPlayerActions(state),
    events,
    ...(error ? { error } : {}),
  };
}

function chronicle(side: SideState, state: WorldState, text: string, source: "txn" | "settle" | "talk" | "system", actor?: "farmer" | WorldState["actors"][keyof WorldState["actors"]]["id"], committed = true): void {
  if (!text) return;
  side.chronicle.push({
    day: state.day,
    period: state.period,
    tick: state.tick,
    text,
    source,
    actor,
    committed,
  });
}

function applyRels(side: SideState, rels: { from: Parameters<typeof addRel>[1]; to: Parameters<typeof addRel>[2]; delta: number }[]): void {
  for (const r of rels) addRel(side.relationships, r.from, r.to, r.delta);
}

export function runNpcPolicies(state: WorldState, side: SideState): { state: WorldState; events: LedgerEvent[]; lines: string[] } {
  let cur = state;
  const events: LedgerEvent[] = [];
  const lines: string[] = [];
  for (const npc of NPC_ORDER) {
    if (cur.weekEnded) break;
    if (cur.actors[npc].busy) continue;
    const pick = chooseNpcAction(cur, npc, side.rng, { gusTreatedWeek: side.gusTreatedWeek });
    side.rng = pick.rng;
    const res = submit(cur, npc, pick.action);
    if (!res.ok) {
      const fallback = submit(cur, npc, { id: "stay", rule: "stay", args: {} });
      if (fallback.ok) {
        cur = fallback.state;
        events.push(fallback.event);
      }
      continue;
    }
    cur = res.state;
    events.push(res.event);
    applyRels(side, res.rel);
    if (res.treat || (pick.action.rule === "gift" && npc === "gus" && pick.action.args.target === "shane")) {
      side.gusTreatedWeek = true;
    }
    if (pick.action.rule !== "stay") {
      lines.push(res.narration);
      chronicle(side, cur, res.narration, "txn", npc, true);
    }
  }
  return { state: cur, events, lines };
}

function copresence(state: WorldState, side: SideState): void {
  const scene = state.actors.farmer.scene;
  for (const id of presentActors(state, scene, "farmer")) {
    addRel(side.relationships, "farmer", id, 1);
    addRel(side.relationships, id, "farmer", 1);
  }
}

export function endPeriod(state: WorldState, side: SideState): { state: WorldState; events: LedgerEvent[]; lines: string[] } {
  const events: LedgerEvent[] = [];
  const lines: string[] = [];
  copresence(state, side);
  side.talksThisPeriod = [];

  const dur = settleDurations(state);
  if (dur.event) {
    state = dur.state;
    events.push(dur.event);
    if (dur.narration) {
      lines.push(dur.narration);
      chronicle(side, state, dur.narration, "settle", undefined, true);
    }
  }

  const adv = advanceTime(state);
  state = adv.state;
  events.push(adv.event);
  lines.push(eventNarration(adv.event));
  chronicle(side, state, eventNarration(adv.event), "settle", undefined, true);

  if (adv.nightSettle) {
    const night = settleNight(state, adv.weekEnd);
    state = night.state;
    events.push(night.event);
    lines.push(eventNarration(night.event));
    chronicle(side, state, eventNarration(night.event), "settle", undefined, true);

    if (state.weekEnded) {
      const r = recap(state, side);
      lines.push(r);
      chronicle(side, state, "春天的第一周结束了。", "system", undefined, true);
      return { state, events, lines };
    }

    const morning = advanceTime(state);
    state = morning.state;
    events.push(morning.event);
    lines.push(eventNarration(morning.event));
    chronicle(side, state, eventNarration(morning.event), "settle", undefined, true);
  }

  const npc = runNpcPolicies(state, side);
  state = npc.state;
  events.push(...npc.events);
  lines.push(...npc.lines);
  return { state, events, lines };
}

export function startNewGame(saveId: string, seed?: number): { bundle: SaveBundle; result: CommandResult; intro: string } {
  const { state: genesis, event } = newWorld();
  const side = initialSide(seed);
  const npc = runNpcPolicies(genesis, side);
  const events: LedgerEvent[] = [event, ...npc.events];
  const state = npc.state;
  assertInvariants(state);
  chronicle(side, state, "春天的第一周开始了。", "system");
  for (const line of npc.lines) {
    /* already chronicled */
  }
  side.introShown = true;
  const bundle: SaveBundle = {
    id: saveId,
    dir: "",
    events,
    side,
    state,
  };
  const opening = npc.lines.length ? "镇上的人开始了今天的日子。\n" + npc.lines.join("\n") : "镇上还很安静。";
  const narration = INTRO + "\n\n" + opening;
  return { bundle, result: result(true, state, side, narration, [{ summary: opening, committed: true }]), intro: INTRO };
}

export function cmdStatus(bundle: SaveBundle): CommandResult {
  return result(true, bundle.state, bundle.side, formatStatus(bundle.state, bundle.side), []);
}

export function cmdActions(bundle: SaveBundle): CommandResult {
  const actions = listPlayerActions(bundle.state);
  return result(true, bundle.state, bundle.side, formatActions(actions), []);
}

export function cmdLog(bundle: SaveBundle, day?: number): CommandResult {
  const lines = bundle.side.chronicle.filter((c) => (day === undefined || c.day === day) && c.text);
  const body =
    lines.length === 0
      ? day
        ? `第 ${day} 天还没有记下任何事。`
        : "还没有记下任何事。"
      : lines
          .map((c) => {
            const when = `第 ${c.day} 天 ${labelPeriod(c.period)}`;
            return `【${when}】${c.text}`;
          })
          .join("\n");
  return result(true, bundle.state, bundle.side, body, lines.map((c) => ({ summary: c.text, committed: !!c.committed })));
}

export function cmdDo(bundle: SaveBundle, actionId: string, extra: string[] = []): CommandResult {
  const state0 = bundle.state;
  const side = bundle.side;
  if (state0.weekEnded && actionId !== "status") {
    const r = recap(state0, side);
    return result(false, state0, side, r, [], "这一周已经结束了。");
  }

  let parsed;
  try {
    parsed = parseAction(actionId, extra);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return result(false, state0, side, "", [], message);
  }

  if (parsed.rule === "status") return cmdStatus(bundle);

  if (parsed.rule === "wait") return cmdWait(bundle);

  if (parsed.rule === "talk") {
    const target = String(parsed.args.target) as Parameters<typeof talkTo>[2];
    const talk = talkTo(state0, side, target);
    if (talk.error) return result(false, state0, side, "", [], talk.error);
    const key = `${state0.tick}:${target}`;
    side.talksThisPeriod.push(key);
    addRel(side.relationships, "farmer", target, 2);
    addRel(side.relationships, target, "farmer", 2);
    chronicle(side, state0, talk.text, "talk", "farmer", false);
      return result(true, bundle.state, side, talk.text, [{ summary: talk.text, committed: false }]);
  }

  const res = submit(state0, "farmer", parsed);
  if (!res.ok) {
    return result(false, state0, side, "", [], res.error);
  }
  bundle.state = res.state;
  bundle.events.push(res.event);
  applyRels(side, res.rel);
  chronicle(side, bundle.state, res.narration, "txn", "farmer", true);
  const evs = [{ summary: res.narration, committed: true }];
  const lines = [res.narration];

  if (res.duration) {
    const ended = endPeriod(bundle.state, side);
    bundle.state = ended.state;
    bundle.events.push(...ended.events);
    lines.push(...ended.lines);
    for (const l of ended.lines) evs.push({ summary: l, committed: true });
  }

  assertInvariants(bundle.state);
  const narration = lines.filter(Boolean).join("\n");
  return result(true, bundle.state, side, narration, evs);
}

export function cmdWait(bundle: SaveBundle): CommandResult {
  if (bundle.state.weekEnded) {
    const r = recap(bundle.state, bundle.side);
    return result(false, bundle.state, bundle.side, r, [], "这一周已经结束了。");
  }
  const ended = endPeriod(bundle.state, bundle.side);
  bundle.state = ended.state;
  bundle.events.push(...ended.events);
  assertInvariants(bundle.state);
  let narration = ended.lines.filter(Boolean).join("\n");
  if (bundle.state.weekEnded) {
    // recap already appended inside endPeriod
  } else {
    narration = narration + "\n\n" + formatStatus(bundle.state, bundle.side);
  }
  return result(
    true,
    bundle.state,
    bundle.side,
    narration,
    ended.lines.map((l) => ({ summary: l, committed: true })),
  );
}

function eventNarration(ev: LedgerEvent): string {
  return ev.type === "genesis" ? "" : ev.narration;
}

function labelPeriod(p: string): string {
  return { morning: "上午", afternoon: "下午", evening: "傍晚", night: "夜里" }[p] ?? p;
}

export function replayEquals(bundle: SaveBundle): boolean {
  const folded = fold(bundle.events);
  return JSON.stringify(folded) === JSON.stringify(bundle.state);
}

void createGenesis;
void formatActions;
