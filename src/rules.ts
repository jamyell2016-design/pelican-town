import {
  ACTOR_NAME,
  CROP_PERIODS,
  ITEM_NAME,
  PERIOD_NAME,
  PLANT_STAMINA,
  SCENE_NAME,
  SHIFT_STAMINA,
  SHIFT_WAGE,
  SHOPS,
  STAMINA_CAP,
  TEND_STAMINA,
  TOOL_UPGRADES,
  TUTOR_FEE,
  TUTOR_STAMINA,
  CARVE_STAMINA,
} from "./catalog.ts";
import { EngineError, allocId, changeQty, setBusy, setScene, updateItem } from "./ledger.ts";
import type { ActorId, Delta, ItemType, LegalAction, RuleId, SceneId, WorldState } from "./types.ts";
import { SCENES } from "./types.ts";
import { goldOf, hasWateringCan, isAuthorized, itemsOf, qtyOf, sameScene, staminaOf } from "./util.ts";

export interface ParsedAction {
  id: string;
  rule: RuleId | "wait" | "status" | "talk";
  args: Record<string, string | number>;
}

export interface ExecResult {
  deltas: Delta[];
  narration: string;
  duration: boolean;
  rel?: { from: ActorId; to: ActorId; delta: number }[];
  treat?: boolean;
}

export function parseAction(id: string, extra: string[] = []): ParsedAction {
  const parts = id.split(".");
  const head = parts[0] ?? "";

  const numArg = (i: number, fallback?: number): number | undefined => {
    const raw = extra[i];
    if (raw === undefined || raw === "") return fallback;
    const n = Number(raw);
    if (!Number.isInteger(n) || n <= 0) throw new EngineError(`数量必须是正整数`);
    return n;
  };

  if (id === "wait") return { id, rule: "wait", args: {} };
  if (id === "status") return { id, rule: "status", args: {} };
  if (id === "rest") return { id, rule: "rest", args: {} };
  if (id === "stay") return { id, rule: "stay", args: {} };
  if (id === "carve") return { id, rule: "carve", args: {} };
  if (id === "tutor") return { id, rule: "tutor", args: {} };
  if (id === "work.ranch" || id === "ranch_shift") return { id: "work.ranch", rule: "ranch_shift", args: {} };

  if (head === "go" && parts[1]) {
    const scene = parts[1] as SceneId;
    if (!SCENES.includes(scene)) throw new EngineError(`未知地点：${parts[1]}`);
    return { id: `go.${scene}`, rule: "go", args: { scene } };
  }
  if (head === "talk" && parts[1]) {
    return { id: `talk.${parts[1]}`, rule: "talk", args: { target: parts[1] } };
  }
  if (head === "plant" && parts[1]) {
    const seed = (parts[2] as ItemType) || "parsnip_seed";
    return { id: `plant.${parts[1]}`, rule: "plant", args: { plot: parts[1], seed } };
  }
  if (head === "tend" && parts[1]) {
    return { id: `tend.${parts[1]}`, rule: "tend", args: { plot: parts[1] } };
  }
  if (head === "harvest" && parts[1]) {
    return { id: `harvest.${parts[1]}`, rule: "harvest", args: { plot: parts[1] } };
  }
  if (head === "buy" && parts[1] && parts[2]) {
    const qty = numArg(0, 1) ?? 1;
    return { id: `buy.${parts[1]}.${parts[2]}`, rule: "buy", args: { shop: parts[1], item: parts[2], qty } };
  }
  if (head === "sell" && parts[1] && parts[2]) {
    const qty = numArg(0, 1) ?? 1;
    return { id: `sell.${parts[1]}.${parts[2]}`, rule: "sell", args: { shop: parts[1], item: parts[2], qty } };
  }
  if (head === "gift" && parts[1] && parts[2]) {
    const qty = numArg(0, 1) ?? 1;
    return { id: `gift.${parts[1]}.${parts[2]}`, rule: "gift", args: { target: parts[1], item: parts[2], qty } };
  }
  if (head === "upgrade" && parts[1]) {
    return { id: `upgrade.${parts[1]}`, rule: "upgrade", args: { tool: parts[1] } };
  }
  if (head === "accept" && parts[1]) {
    return { id: `accept.${parts[1]}`, rule: "accept", args: { offerId: parts[1] } };
  }
  if (head === "revoke" && parts[1]) {
    return { id: `revoke.${parts[1]}`, rule: "revoke", args: { offerId: parts[1] } };
  }
  if (head === "offer") {
    // offer.giveType.askType.askQty  [giveQty] [to]
    const giveType = (parts[1] ?? extra[0]) as ItemType;
    const askType = (parts[2] ?? extra[1]) as ItemType;
    const askQty = Number(parts[3] ?? extra[2]);
    const giveQty = Number(extra[0] && parts[3] ? extra[0] : 1);
    const to = (parts[4] ?? (parts[3] ? extra[1] : extra[3]) ?? "*") as string;
    if (!giveType || !askType || !Number.isInteger(askQty) || askQty <= 0) {
      throw new EngineError("报价用法：offer.<拿出的物品>.<想要的物品>.<数量> [给出数量] [对象]");
    }
    const gq = Number.isInteger(giveQty) && giveQty > 0 ? giveQty : 1;
    return {
      id: `offer.${giveType}.${askType}.${askQty}`,
      rule: "offer",
      args: { giveType, askType, askQty, giveQty: gq, to },
    };
  }
  throw new EngineError(`无法识别的行动：${id}`);
}

export function preflight(state: WorldState, actor: ActorId, action: ParsedAction): string | null {
  if (state.weekEnded && action.rule !== "status") return "这一周已经结束了。";
  if (action.rule === "wait" || action.rule === "status" || action.rule === "talk") return null;
  if (state.period === "night" && action.rule !== "rest" && action.rule !== "stay") {
    return "夜里不能再出门办事，先休息吧。";
  }
  const busy = state.actors[actor]?.busy;
  if (busy && action.rule !== "stay") return `${ACTOR_NAME[actor]}这个时段已经在忙了。`;

  switch (action.rule) {
    case "go": {
      const scene = action.args.scene as SceneId;
      if (!SCENES.includes(scene)) return "没有这个地点。";
      if (state.actors[actor].scene === scene) return `已经在${SCENE_NAME[scene]}了。`;
      return null;
    }
    case "stay":
      return null;
    case "rest":
      if (staminaOf(state, actor) >= STAMINA_CAP) return "体力已经满了。";
      return null;
    case "gift": {
      const target = action.args.target as ActorId;
      const item = action.args.item as ItemType;
      const qty = Number(action.args.qty) || 1;
      if (!state.actors[target]) return "没有这个人。";
      if (target === actor) return "不能送给自己。";
      if (!sameScene(state, actor, target)) return `${ACTOR_NAME[target]}不在这里。`;
      if (item === "stamina" || item === "empty_plot" || item === "growing_plot") return "这件东西不能赠送。";
      if (qtyOf(state, actor, item) < qty) return `你没有足够的${ITEM_NAME[item] ?? item}。`;
      return null;
    }
    case "buy": {
      const shop = SHOPS[action.args.shop as keyof typeof SHOPS];
      if (!shop) return "没有这家店。";
      const item = action.args.item as ItemType;
      const qty = Number(action.args.qty) || 1;
      const price = shop.sellToPlayer[item];
      if (price === undefined) return "这家店不卖这个。";
      if (state.actors[actor].scene !== shop.scene) return `要到${SCENE_NAME[shop.scene]}才能买。`;
      if (state.actors[shop.owner].scene !== shop.scene) return `${ACTOR_NAME[shop.owner]}不在店里，现在买不成。`;
      if (!shop.periods.includes(state.period)) return `${ACTOR_NAME[shop.owner]}这会儿已经打烊了。`;
      if (qtyOf(state, shop.owner, item) < qty) return "存货不够了。";
      if (goldOf(state, actor) < price * qty) return "金子不够。";
      return null;
    }
    case "sell": {
      const shop = SHOPS[action.args.shop as keyof typeof SHOPS];
      if (!shop) return "没有这家店。";
      const item = action.args.item as ItemType;
      const qty = Number(action.args.qty) || 1;
      const price = shop.buyFromPlayer[item];
      if (price === undefined) return "这家店不收这个。";
      if (state.actors[actor].scene !== shop.scene) return `要到${SCENE_NAME[shop.scene]}才能卖。`;
      if (state.actors[shop.owner].scene !== shop.scene) return `${ACTOR_NAME[shop.owner]}不在店里，现在卖不成。`;
      if (!shop.periods.includes(state.period)) return `${ACTOR_NAME[shop.owner]}这会儿已经打烊了。`;
      if (qtyOf(state, actor, item) < qty) return `你没有足够的${ITEM_NAME[item] ?? item}。`;
      if (goldOf(state, shop.owner) < price * qty) return `${ACTOR_NAME[shop.owner]}这会儿收不了这么多货。`;
      return null;
    }
    case "plant": {
      const plotId = String(action.args.plot);
      const seed = (action.args.seed as ItemType) || "parsnip_seed";
      if (state.actors[actor].scene !== "farm") return "只有在农场才能播种。";
      const plot = state.items[plotId];
      if (!plot || plot.owner !== actor || plot.type !== "empty_plot") return "这不是一块可用的空地。";
      if (seed !== "parsnip_seed") return "这周只能种防风草。";
      if (qtyOf(state, actor, seed) < 1) return "没有防风草种子了。";
      if (staminaOf(state, actor) < PLANT_STAMINA) return "体力不够，播不了种。";
      return null;
    }
    case "tend": {
      const plotId = String(action.args.plot);
      if (state.actors[actor].scene !== "farm") return "只有在农场才能照料作物。";
      const plot = state.items[plotId];
      if (!plot || plot.owner !== actor || plot.type !== "growing_plot") return "这里没有正在生长的作物。";
      if (plot.attrs.ready) return "作物已经熟了，该收获了。";
      if ((plot.attrs.tendedDays ?? []).includes(state.day)) return "今天已经浇过这垄地了。";
      if (!hasWateringCan(state, actor)) return "需要喷壶才能浇水。";
      if (staminaOf(state, actor) < TEND_STAMINA) return "体力不够，浇不了水。";
      return null;
    }
    case "harvest": {
      const plotId = String(action.args.plot);
      if (state.actors[actor].scene !== "farm") return "只有在农场才能收获。";
      const plot = state.items[plotId];
      if (!plot || plot.owner !== actor || plot.type !== "growing_plot") return "这里没有可收的作物。";
      const ready = plot.attrs.ready || state.tick >= (plot.attrs.dueTick ?? Infinity);
      if (!ready) return "还没长成，不能收。";
      return null;
    }
    case "ranch_shift": {
      if (!isAuthorized(state, actor, "ranch_shift")) return `${ACTOR_NAME[actor]}没有在牧场打工的授权。`;
      if (state.actors[actor].scene !== "ranch") return "要在牧场才能开工。";
      if (state.period !== "morning" && state.period !== "afternoon") return "牧场这会儿不安排工时。";
      if (staminaOf(state, actor) < SHIFT_STAMINA) return "体力不够，干不完这一班。";
      // 金库够不够在班次结束时由 settleDurations 结算：不够则「工钱没有到手」，不在开工时拦死。
      return null;
    }
    case "upgrade": {
      const toolKey = String(action.args.tool);
      const up = TOOL_UPGRADES[toolKey];
      if (!up) return "这种工具没法升级。";
      if (state.actors[actor].scene !== "forge") return "要到铁匠铺才能升级工具。";
      if (state.actors.clint.scene !== "forge") return "克林特不在铺里。";
      if (state.period === "night") return "铁匠铺打烊了。";
      if (qtyOf(state, actor, up.from) < 1) return `你没有${ITEM_NAME[up.from]}。`;
      if (qtyOf(state, actor, "copper_ore") < up.ore) return "铜矿石不够。";
      if (goldOf(state, actor) < up.gold) return "金子不够支付升级。";
      return null;
    }
    case "carve": {
      if (qtyOf(state, actor, "wood") < 1) return "没有木头，做不成木雕。";
      if (staminaOf(state, actor) < CARVE_STAMINA) return "体力不够，雕不了。";
      return null;
    }
    case "tutor": {
      if (actor === "penny") return "佩妮不能给自己上课。";
      if (!sameScene(state, actor, "penny")) return "佩妮不在这里。";
      if (goldOf(state, actor) < TUTOR_FEE) return "金子不够支付课酬。";
      if (staminaOf(state, "penny") < TUTOR_STAMINA) return "佩妮这会儿太累了，上不了课。";
      return null;
    }
    case "offer": {
      const giveType = action.args.giveType as ItemType;
      const giveQty = Number(action.args.giveQty) || 1;
      const askType = action.args.askType as ItemType;
      const askQty = Number(action.args.askQty);
      if (giveType === "stamina" || askType === "stamina") return "体力不能拿来报价。";
      if (giveType === "empty_plot" || giveType === "growing_plot") return "田地不能报价。";
      if (qtyOf(state, actor, giveType) < giveQty) return `没有足够的${ITEM_NAME[giveType] ?? giveType}。`;
      if (!askType || !Number.isInteger(askQty) || askQty <= 0) return "报价数量不合法。";
      return null;
    }
    case "accept": {
      const offer = state.offers[String(action.args.offerId)];
      if (!offer) return "没有这笔报价。";
      if (offer.from === actor) return "不能接受自己的报价。";
      if (offer.to !== "*" && offer.to !== actor) return "这笔报价不是给你的。";
      if (!sameScene(state, actor, offer.from)) return `${ACTOR_NAME[offer.from]}不在这里，没法成交。`;
      if (qtyOf(state, offer.from, offer.giveType) < offer.giveQty) return "对方已经没有那件东西了。";
      if (qtyOf(state, actor, offer.askType) < offer.askQty) return "你给不出对方要的东西。";
      return null;
    }
    case "revoke": {
      const offer = state.offers[String(action.args.offerId)];
      if (!offer) return "没有这笔报价。";
      if (offer.from !== actor) return "只能撤销自己的报价。";
      return null;
    }
    default:
      return "未知规则。";
  }
}

export function execute(state: WorldState, actor: ActorId, action: ParsedAction): ExecResult {
  const err = preflight(state, actor, action);
  if (err) throw new EngineError(err);
  const deltas: Delta[] = [];
  const name = ACTOR_NAME[actor];

  switch (action.rule) {
    case "go": {
      const scene = action.args.scene as SceneId;
      setScene(state, deltas, actor, scene);
      maybeFriday(state, deltas, actor);
      return { deltas, narration: `${name}来到了${SCENE_NAME[scene]}。`, duration: false };
    }
    case "stay":
      return { deltas, narration: `${name}留在${SCENE_NAME[state.actors[actor].scene]}。`, duration: false };
    case "rest": {
      const cur = staminaOf(state, actor);
      const add = STAMINA_CAP - cur;
      if (add > 0) changeQty(state, deltas, actor, "stamina", add);
      setBusy(state, deltas, actor, { rule: "rest", payload: {} });
      return {
        deltas,
        narration: `${name}坐下歇了一歇，体力恢复到了 ${STAMINA_CAP}。`,
        duration: true,
      };
    }
    case "gift": {
      const target = action.args.target as ActorId;
      const item = action.args.item as ItemType;
      const qty = Number(action.args.qty) || 1;
      const originTick = createdTickOf(state, actor, item);
      changeQty(state, deltas, actor, item, -qty);
      changeQty(state, deltas, target, item, qty, { createdTick: originTick });
      return {
        deltas,
        narration: `${name}把${itemLabel(item, qty)}送给了${ACTOR_NAME[target]}。`,
        duration: false,
        rel: [
          { from: target, to: actor, delta: relForGift(item) },
          { from: actor, to: target, delta: 4 },
        ],
      };
    }
    case "buy": {
      const shop = SHOPS[action.args.shop as keyof typeof SHOPS];
      const item = action.args.item as ItemType;
      const qty = Number(action.args.qty) || 1;
      const price = shop.sellToPlayer[item]! * qty;
      changeQty(state, deltas, actor, "gold", -price);
      changeQty(state, deltas, shop.owner, "gold", price);
      changeQty(state, deltas, shop.owner, item, -qty);
      changeQty(state, deltas, actor, item, qty, { createdTick: state.tick });
      return {
        deltas,
        narration: `${name}在${ACTOR_NAME[shop.owner]}的店里买下了${itemLabel(item, qty)}，付了 ${price} 金。`,
        duration: false,
      };
    }
    case "sell": {
      const shop = SHOPS[action.args.shop as keyof typeof SHOPS];
      const item = action.args.item as ItemType;
      const qty = Number(action.args.qty) || 1;
      const price = shop.buyFromPlayer[item]! * qty;
      changeQty(state, deltas, actor, item, -qty);
      changeQty(state, deltas, shop.owner, item, qty, { createdTick: state.tick });
      changeQty(state, deltas, shop.owner, "gold", -price);
      changeQty(state, deltas, actor, "gold", price);
      if ((item === "parsnip" || item === "parsnip_poor") && actor === "farmer") {
        deltas.push({ op: "flag", key: "cropSold", value: true });
        state.flags.cropSold = true;
      }
      return {
        deltas,
        narration: `${name}把${itemLabel(item, qty)}卖给了${ACTOR_NAME[shop.owner]}，收下 ${price} 金。`,
        duration: false,
      };
    }
    case "plant": {
      const plotId = String(action.args.plot);
      const seed = "parsnip_seed" as ItemType;
      changeQty(state, deltas, actor, seed, -1);
      changeQty(state, deltas, actor, "stamina", -PLANT_STAMINA);
      updateItem(state, deltas, plotId, {
        crop: "parsnip",
        plantedTick: state.tick,
        dueTick: state.tick + CROP_PERIODS,
        tendedDays: [],
        ready: false,
      }, "growing_plot");
      return {
        deltas,
        narration: `${name}在${plotLabel(plotId)}播下了防风草种子。`,
        duration: false,
      };
    }
    case "tend": {
      const plotId = String(action.args.plot);
      const plot = state.items[plotId]!;
      const days = [...(plot.attrs.tendedDays ?? []), state.day];
      changeQty(state, deltas, actor, "stamina", -TEND_STAMINA);
      updateItem(state, deltas, plotId, { ...plot.attrs, tendedDays: days });
      return { deltas, narration: `${name}给${plotLabel(plotId)}浇了水。`, duration: false };
    }
    case "harvest": {
      const plotId = String(action.args.plot);
      const plot = state.items[plotId]!;
      const plantedDay = Math.floor((plot.attrs.plantedTick ?? 0) / 4) + 1;
      const dueDay = Math.floor((plot.attrs.dueTick ?? state.tick) / 4) + 1;
      // Need tend on each day from plantedDay through dueDay-1
      const needed: number[] = [];
      for (let d = plantedDay; d < dueDay; d++) needed.push(d);
      const tended = new Set(plot.attrs.tendedDays ?? []);
      const full = needed.every((d) => tended.has(d));
      const crop: ItemType = full ? "parsnip" : "parsnip_poor";
      updateItem(state, deltas, plotId, {}, "empty_plot");
      changeQty(state, deltas, actor, crop, 1, { createdTick: state.tick });
      const label = full ? "一棵结实的防风草" : "一棵长得瘦弱的防风草（这几天少浇了水）";
      return { deltas, narration: `${name}从${plotLabel(plotId)}收获了${label}。`, duration: false };
    }
    case "ranch_shift": {
      changeQty(state, deltas, actor, "stamina", -SHIFT_STAMINA);
      setBusy(state, deltas, actor, { rule: "ranch_shift", payload: { wage: SHIFT_WAGE, from: "marnie" } });
      return {
        deltas,
        narration: `${name}在牧场上了工，这一班结束时会从牧场金库领到 ${SHIFT_WAGE} 金。`,
        duration: true,
      };
    }
    case "upgrade": {
      const toolKey = String(action.args.tool);
      const up = TOOL_UPGRADES[toolKey]!;
      const tool = itemsOf(state, actor, up.from)[0];
      if (!tool) throw new EngineError("没有这件工具。");
      changeQty(state, deltas, actor, "gold", -up.gold);
      changeQty(state, deltas, "clint", "gold", up.gold);
      changeQty(state, deltas, actor, "copper_ore", -up.ore);
      setBusy(state, deltas, actor, {
        rule: "upgrade",
        payload: { toolId: tool.id, fromType: up.from, toType: up.to },
      });
      return {
        deltas,
        narration: `${name}把${ITEM_NAME[up.from]}和铜矿石交给克林特，并付了 ${up.gold} 金。这一时段结束时就能取回升级后的工具。`,
        duration: true,
      };
    }
    case "carve": {
      changeQty(state, deltas, actor, "wood", -1);
      changeQty(state, deltas, actor, "stamina", -CARVE_STAMINA);
      changeQty(state, deltas, actor, "wood_carving", 1, { createdTick: state.tick });
      return { deltas, narration: `${name}把一块木头雕成了一件小木雕。`, duration: false };
    }
    case "tutor": {
      changeQty(state, deltas, actor, "gold", -TUTOR_FEE);
      changeQty(state, deltas, "penny", "gold", TUTOR_FEE);
      changeQty(state, deltas, "penny", "stamina", -TUTOR_STAMINA);
      setBusy(state, deltas, actor, { rule: "tutor", payload: { with: "penny" } });
      setBusy(state, deltas, "penny", { rule: "tutor", payload: { with: actor } });
      return {
        deltas,
        narration: `${name}付了 ${TUTOR_FEE} 金，请佩妮上了一课。这一时段就这样过去了。`,
        duration: true,
        rel: [
          { from: "penny", to: actor, delta: 10 },
          { from: actor, to: "penny", delta: 8 },
        ],
      };
    }
    case "offer": {
      const offerId = allocId(state, deltas, "offer", actor);
      const offer = {
        id: offerId,
        from: actor,
        to: (String(action.args.to || "*") as ActorId | "*") || "*",
        giveType: action.args.giveType as ItemType,
        giveQty: Number(action.args.giveQty) || 1,
        askType: action.args.askType as ItemType,
        askQty: Number(action.args.askQty),
      };
      if (offer.to !== "*" && !state.actors[offer.to as ActorId]) offer.to = "*";
      deltas.push({ op: "offer_create", offer });
      state.offers[offer.id] = offer;
      const toLabel = offer.to === "*" ? "任何人" : ACTOR_NAME[offer.to];
      return {
        deltas,
        narration: `${name}挂出一笔报价：用${itemLabel(offer.giveType, offer.giveQty)}换${itemLabel(offer.askType, offer.askQty)}，对象是${toLabel}。`,
        duration: false,
      };
    }
    case "accept": {
      const offer = state.offers[String(action.args.offerId)]!;
      changeQty(state, deltas, offer.from, offer.giveType, -offer.giveQty);
      changeQty(state, deltas, actor, offer.giveType, offer.giveQty, { createdTick: state.tick });
      changeQty(state, deltas, actor, offer.askType, -offer.askQty);
      changeQty(state, deltas, offer.from, offer.askType, offer.askQty, { createdTick: state.tick });
      deltas.push({ op: "offer_remove", offerId: offer.id });
      delete state.offers[offer.id];
      return {
        deltas,
        narration: `${name}接受了${ACTOR_NAME[offer.from]}的报价：用${itemLabel(offer.askType, offer.askQty)}换得${itemLabel(offer.giveType, offer.giveQty)}。`,
        duration: false,
        rel: [
          { from: offer.from, to: actor, delta: 6 },
          { from: actor, to: offer.from, delta: 6 },
        ],
      };
    }
    case "revoke": {
      const offer = state.offers[String(action.args.offerId)]!;
      deltas.push({ op: "offer_remove", offerId: offer.id });
      delete state.offers[offer.id];
      return { deltas, narration: `${name}撤销了一笔报价。`, duration: false };
    }
    default:
      throw new EngineError("这条规则不能作为事务提交。");
  }
}

function maybeFriday(state: WorldState, deltas: Delta[], actor: ActorId): void {
  if (actor !== "farmer") return;
  if (state.day === 5 && state.period === "evening" && state.actors.farmer.scene === "saloon" && !state.flags.fridaySaloon) {
    deltas.push({ op: "flag", key: "fridaySaloon", value: true });
    state.flags.fridaySaloon = true;
  }
}

export function flagFridayIfNeeded(state: WorldState, deltas: Delta[]): void {
  maybeFriday(state, deltas, "farmer");
}

function itemLabel(type: ItemType, qty: number): string {
  const n = ITEM_NAME[type] ?? type;
  return qty === 1 ? n : `${n} x${qty}`;
}

function plotLabel(id: string): string {
  const m = id.match(/(\d+)/);
  return m ? `${m[1]} 号地` : id;
}

function relForGift(item: ItemType): number {
  if (item === "beer" || item === "soup" || item === "meal" || item === "bread" || item === "salad") return 12;
  if (item === "wood_carving" || item === "gold") return 14;
  if (item === "parsnip" || item === "egg") return 10;
  return 8;
}

function createdTickOf(state: WorldState, owner: ActorId, type: ItemType): number | undefined {
  const it = itemsOf(state, owner, type)[0];
  return it?.attrs.createdTick;
}

export function shopIsOpen(state: WorldState, shopId: keyof typeof SHOPS): boolean {
  const shop = SHOPS[shopId];
  return (
    shop.periods.includes(state.period) &&
    state.actors[shop.owner].scene === shop.scene
  );
}

/** Build candidate action ids for listing (not including talk/wait/status). */
export function candidateActions(state: WorldState, actor: ActorId): ParsedAction[] {
  const out: ParsedAction[] = [];
  const scene = state.actors[actor].scene;
  for (const s of SCENES) {
    if (s !== scene) out.push({ id: `go.${s}`, rule: "go", args: { scene: s } });
  }
  out.push({ id: "stay", rule: "stay", args: {} });
  if (staminaOf(state, actor) < STAMINA_CAP) out.push({ id: "rest", rule: "rest", args: {} });

  for (const other of Object.values(state.actors)) {
    if (other.id === actor) continue;
    if (other.scene !== scene) continue;
    for (const it of itemsOf(state, actor)) {
      if (it.type === "stamina" || it.type === "empty_plot" || it.type === "growing_plot") continue;
      if (it.qty <= 0) continue;
      out.push({ id: `gift.${other.id}.${it.type}`, rule: "gift", args: { target: other.id, item: it.type, qty: 1 } });
    }
  }

  for (const shop of Object.values(SHOPS)) {
    for (const item of Object.keys(shop.sellToPlayer) as ItemType[]) {
      out.push({ id: `buy.${shop.id}.${item}`, rule: "buy", args: { shop: shop.id, item, qty: 1 } });
    }
    for (const item of Object.keys(shop.buyFromPlayer) as ItemType[]) {
      const q = qtyOf(state, actor, item);
      if (q > 0) {
        out.push({ id: `sell.${shop.id}.${item}`, rule: "sell", args: { shop: shop.id, item, qty: q } });
        if (q > 1) out.push({ id: `sell.${shop.id}.${item}`, rule: "sell", args: { shop: shop.id, item, qty: 1 } });
      }
    }
  }

  for (const it of itemsOf(state, actor, "empty_plot")) {
    out.push({ id: `plant.${it.id}`, rule: "plant", args: { plot: it.id, seed: "parsnip_seed" } });
  }
  for (const it of itemsOf(state, actor, "growing_plot")) {
    out.push({ id: `tend.${it.id}`, rule: "tend", args: { plot: it.id } });
    out.push({ id: `harvest.${it.id}`, rule: "harvest", args: { plot: it.id } });
  }

  out.push({ id: "work.ranch", rule: "ranch_shift", args: {} });
  out.push({ id: "upgrade.hoe", rule: "upgrade", args: { tool: "hoe" } });
  out.push({ id: "upgrade.watering_can", rule: "upgrade", args: { tool: "watering_can" } });
  out.push({ id: "carve", rule: "carve", args: {} });
  out.push({ id: "tutor", rule: "tutor", args: {} });

  for (const offer of Object.values(state.offers)) {
    out.push({ id: `accept.${offer.id}`, rule: "accept", args: { offerId: offer.id } });
    out.push({ id: `revoke.${offer.id}`, rule: "revoke", args: { offerId: offer.id } });
  }

  // Leah / player can post a default carving offer
  if (qtyOf(state, actor, "wood_carving") > 0) {
    out.push({
      id: "offer.wood_carving.gold.100",
      rule: "offer",
      args: { giveType: "wood_carving", giveQty: 1, askType: "gold", askQty: 100, to: "*" },
    });
  }

  return out;
}

export function toLegalAction(a: ParsedAction, state: WorldState, actor: ActorId): LegalAction {
  const label = labelOf(a, state, actor);
  const kind: LegalAction["kind"] =
    a.rule === "go"
      ? "move"
      : a.rule === "gift" || a.rule === "offer" || a.rule === "accept" || a.rule === "revoke"
        ? "social"
        : a.rule === "buy" || a.rule === "sell"
          ? "trade"
          : a.rule === "plant" || a.rule === "tend" || a.rule === "harvest" || a.rule === "carve" || a.rule === "upgrade"
            ? "craft"
            : a.rule === "ranch_shift" || a.rule === "tutor" || a.rule === "rest"
              ? "work"
              : "work";
  return { id: actionIdWithQty(a), rule: a.rule as LegalAction["rule"], label, args: a.args, kind };
}

function actionIdWithQty(a: ParsedAction): string {
  if ((a.rule === "buy" || a.rule === "sell" || a.rule === "gift") && Number(a.args.qty) > 1) {
    return a.id; // qty passed as extra arg in CLI
  }
  return a.id;
}

function labelOf(a: ParsedAction, state: WorldState, actor: ActorId): string {
  switch (a.rule) {
    case "go":
      return `前往${SCENE_NAME[a.args.scene as SceneId]}`;
    case "stay":
      return `留在${SCENE_NAME[state.actors[actor].scene]}`;
    case "rest":
      return "休息，恢复体力（本时段结束）";
    case "gift":
      return `把${ITEM_NAME[a.args.item as ItemType]}送给${ACTOR_NAME[a.args.target as ActorId]}`;
    case "buy": {
      const shop = SHOPS[a.args.shop as keyof typeof SHOPS];
      const item = a.args.item as ItemType;
      const qty = Number(a.args.qty) || 1;
      const price = (shop?.sellToPlayer[item] ?? 0) * qty;
      const q = qty > 1 ? ` x${qty}` : "";
      return `向${ACTOR_NAME[shop.owner]}买${ITEM_NAME[item]}${q}（${price} 金）`;
    }
    case "sell": {
      const shop = SHOPS[a.args.shop as keyof typeof SHOPS];
      const item = a.args.item as ItemType;
      const qty = Number(a.args.qty) || 1;
      const price = (shop?.buyFromPlayer[item] ?? 0) * qty;
      const q = qty > 1 ? ` x${qty}` : "";
      return `把${ITEM_NAME[item]}${q}卖给${ACTOR_NAME[shop.owner]}（${price} 金）`;
    }
    case "plant":
      return `在${plotLabel(String(a.args.plot))}播种防风草`;
    case "tend":
      return `给${plotLabel(String(a.args.plot))}浇水`;
    case "harvest":
      return `收获${plotLabel(String(a.args.plot))}`;
    case "ranch_shift":
      return `在牧场打工（一班，工钱 ${SHIFT_WAGE} 金）`;
    case "upgrade":
      return `请克林特把${ITEM_NAME[TOOL_UPGRADES[String(a.args.tool)]?.from ?? "hoe"]}升级为铜质（${TOOL_UPGRADES[String(a.args.tool)]?.gold ?? 0} 金，耗时一个时段）`;
    case "carve":
      return "用一块木头雕一件木雕";
    case "tutor":
      return `请佩妮上课（${TUTOR_FEE} 金，耗时一个时段）`;
    case "offer":
      return `报价：用${ITEM_NAME[a.args.giveType as ItemType]} x${a.args.giveQty} 换 ${ITEM_NAME[a.args.askType as ItemType]} x${a.args.askQty}`;
    case "accept": {
      const o = state.offers[String(a.args.offerId)];
      if (!o) return "接受报价";
      return `接受${ACTOR_NAME[o.from]}的报价：用${itemLabel(o.askType, o.askQty)}换${itemLabel(o.giveType, o.giveQty)}`;
    }
    case "revoke":
      return "撤销自己的报价";
    default:
      return a.id;
  }
}

void PERIOD_NAME;
