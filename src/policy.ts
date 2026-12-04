/** If-then NPC policy. No LLM. Picks one legal ledger action (or stay). Never submits `wait`. */
import { SHOPS, SHIFT_WAGE } from "./catalog.ts";
import type { ActorId, WorldState } from "./types.ts";
import type { ParsedAction } from "./rules.ts";
import { candidateActions, preflight } from "./rules.ts";
import { goldOf, qtyOf, sameScene } from "./util.ts";
import { nextRng } from "./util.ts";

export const NPC_ORDER: Exclude<ActorId, "farmer">[] = [
  "pierre",
  "marnie",
  "clint",
  "leah",
  "penny",
  "lewis",
  "shane",
  "gus",
];

export interface PolicyPick {
  action: ParsedAction;
  reason: string;
  rng: number;
}

function legal(state: WorldState, actor: ActorId): ParsedAction[] {
  return candidateActions(state, actor).filter((a) => preflight(state, actor, a) === null && a.rule !== "rest");
}

function has(actions: ParsedAction[], id: string): ParsedAction | undefined {
  return actions.find((a) => a.id === id || (a.rule === "go" && a.id === id));
}

export function chooseNpcAction(
  state: WorldState,
  actor: Exclude<ActorId, "farmer">,
  rng: number,
  side: { gusTreatedWeek: boolean },
): PolicyPick {
  const actions = legal(state, actor);
  const stay: ParsedAction = { id: "stay", rule: "stay", args: {} };
  const pick = (action: ParsedAction | undefined, reason: string, seed = rng): PolicyPick | null => {
    if (!action) return null;
    if (preflight(state, actor, action) !== null) return null;
    return { action, reason, rng: seed };
  };

  const period = state.period;
  const scene = state.actors[actor].scene;
  let seed = rng;

  const roll = (): number => {
    const r = nextRng(seed);
    seed = r.seed;
    return r.value;
  };

  if (actor === "pierre") {
    if (period === "morning" || period === "afternoon") {
      return pick(has(actions, "go.store"), "营业时间回到杂货店", seed) ?? pick(stay, "守在店里", seed)!;
    }
    if (period === "evening") {
      // Deterministic: go to saloon on days 1, 3, 5, 7; otherwise stay / square
      if (state.day % 2 === 1) {
        return pick(has(actions, "go.saloon"), "傍晚去酒馆坐坐", seed) ?? pick(stay, "留在原地", seed)!;
      }
      return pick(has(actions, "go.square"), "傍晚到广场转转", seed) ?? pick(stay, "留在原地", seed)!;
    }
    return pick(stay, "夜里休息", seed)!;
  }

  if (actor === "marnie") {
    if (period === "morning" || period === "afternoon") {
      if (scene !== "ranch") {
        return pick(has(actions, "go.ranch"), "回牧场照看", seed) ?? pick(stay, "留在原地", seed)!;
      }
      // May gift food to Shane even when tight, if he's here and she has bread
      if (
        sameScene(state, "marnie", "shane") &&
        qtyOf(state, "marnie", "bread") > 0 &&
        (state.day === 2 || state.day === 5) &&
        period === "morning"
      ) {
        const g = has(actions, "gift.shane.bread") ?? actions.find((a) => a.rule === "gift" && a.args.target === "shane" && a.args.item === "bread");
        const p = pick(g, "把面包递给谢恩", seed);
        if (p) return p;
      }
      return pick(stay, "在牧场做事", seed)!;
    }
    if (period === "evening") {
      return pick(has(actions, "go.square"), "傍晚到广场", seed) ?? pick(stay, "留在牧场", seed)!;
    }
    return pick(stay, "夜里休息", seed)!;
  }

  if (actor === "shane") {
    if (period === "morning") {
      if (scene !== "ranch") {
        return pick(has(actions, "go.ranch"), "去牧场准备打工", seed) ?? pick(stay, "留在原地", seed)!;
      }
      if (goldOf(state, "shane") < 120) {
        const work = has(actions, "work.ranch") ?? actions.find((a) => a.rule === "ranch_shift");
        const p = pick(work, "金子不多，先去牧场打工", seed);
        if (p) return p;
      }
      return pick(stay, "在牧场待着", seed)!;
    }
    if (period === "afternoon") {
      // Leave for the saloon so evening buy is possible
      return pick(has(actions, "go.saloon"), "收工后往酒馆走", seed) ?? pick(stay, "留在原地", seed)!;
    }
    if (period === "evening") {
      if (scene !== "saloon") {
        return pick(has(actions, "go.saloon"), "去酒馆", seed) ?? pick(stay, "留在原地", seed)!;
      }
      const beer = SHOPS.gus.sellToPlayer.beer ?? 40;
      if (goldOf(state, "shane") >= beer) {
        const buy = has(actions, "buy.gus.beer") ?? actions.find((a) => a.rule === "buy" && a.args.item === "beer");
        const p = pick(buy, "买一杯啤酒", seed);
        if (p) return p;
      }
      return pick(stay, "在酒馆坐着", seed)!;
    }
    return pick(stay, "夜里休息", seed)!;
  }

  if (actor === "gus") {
    if (scene !== "saloon") {
      return pick(has(actions, "go.saloon"), "回酒馆看店", seed) ?? pick(stay, "留在原地", seed)!;
    }
    if (period === "evening") {
      const shaneHere = state.actors.shane.scene === "saloon";
      const shaneGold = goldOf(state, "shane");
      if (shaneHere && !side.gusTreatedWeek && qtyOf(state, "gus", "soup") > 0 && shaneGold < 80) {
        const g = actions.find((a) => a.rule === "gift" && a.args.target === "shane" && a.args.item === "soup");
        const p = pick(g, "看谢恩口袋紧，把自己的汤推过去", seed);
        if (p) {
          p.reason = "看谢恩口袋紧，把自己的汤推过去";
          return p;
        }
      }
      return pick(stay, "在吧台招呼客人", seed)!;
    }
    return pick(stay, "在酒馆里收拾", seed)!;
  }

  if (actor === "clint") {
    if (scene !== "forge") return pick(has(actions, "go.forge"), "回铁匠铺", seed) ?? pick(stay, "留在原地", seed)!;
    return pick(stay, "守在铁匠铺", seed)!;
  }

  if (actor === "leah") {
    if (period === "morning" || period === "afternoon") {
      if (qtyOf(state, "leah", "wood") > 0 && qtyOf(state, "leah", "wood_carving") < 2) {
        const p = pick(actions.find((a) => a.rule === "carve"), "先把木头做成木雕", seed);
        if (p) return p;
      }
      if (qtyOf(state, "leah", "wood_carving") > 0 && Object.values(state.offers).every((o) => o.from !== "leah")) {
        const p = pick(
          actions.find((a) => a.rule === "offer" && a.args.giveType === "wood_carving"),
          "把木雕挂出来卖",
          seed,
        );
        if (p) return p;
      }
      if (scene !== "square") return pick(has(actions, "go.square"), "去广场", seed) ?? pick(stay, "留在原地", seed)!;
      return pick(stay, "在广场做事", seed)!;
    }
    if (period === "evening") {
      const dest = state.day % 2 === 0 ? "go.saloon" : "go.square";
      return pick(has(actions, dest), "傍晚出门走走", seed) ?? pick(stay, "留在原地", seed)!;
    }
    return pick(stay, "夜里休息", seed)!;
  }

  if (actor === "penny") {
    if (period === "evening") {
      // Frugal, no beer — stay at square or go square, never buy beer
      return pick(has(actions, "go.square"), "傍晚回广场", seed) ?? pick(stay, "安静地待着", seed)!;
    }
    if (period === "afternoon" && state.day % 2 === 0) {
      return pick(has(actions, "go.farm"), "下午路过农场", seed) ?? pick(stay, "留在原地", seed)!;
    }
    if (scene !== "square") return pick(has(actions, "go.square"), "去广场", seed) ?? pick(stay, "留在原地", seed)!;
    return pick(stay, "在广场看书", seed)!;
  }

  if (actor === "lewis") {
    if (period === "evening") {
      return pick(has(actions, "go.saloon"), "傍晚去酒馆", seed) ?? pick(stay, "留在原地", seed)!;
    }
    if (period === "afternoon" && state.actors.marnie.scene === "square" && scene === "square" && qtyOf(state, "lewis", "bread") > 0 && state.day === 3) {
      const g = actions.find((a) => a.rule === "gift" && a.args.target === "marnie" && a.args.item === "bread");
      const p = pick(g, "把面包送给玛妮", seed);
      if (p) return p;
    }
    if (scene !== "square") return pick(has(actions, "go.square"), "到广场上走走", seed) ?? pick(stay, "留在原地", seed)!;
    return pick(stay, "在广场上巡看", seed)!;
  }

  void roll;
  void SHIFT_WAGE;
  return pick(stay, "留下", seed)!;
}
