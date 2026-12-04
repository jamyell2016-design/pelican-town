/** 社交版 NPC 账本决策：在 if-then 基线之上读取关系/承诺/意图，所有动作都过引擎 preflight，失败回退 stay。 */
import { SHOPS } from "../catalog.ts";
import { chooseNpcAction } from "../policy.ts";
import type { ParsedAction } from "../rules.ts";
import { preflight } from "../rules.ts";
import { SCENES } from "../types.ts";
import type { SceneId } from "../types.ts";
import { goldOf, qtyOf } from "../util.ts";
import { execLedger, giftItem, goTo, STAY } from "./ledger-bridge.ts";
import { resolveBinary } from "./decide.ts";
import { emitObservation, registerSensitive } from "./observe.ts";
import { startRumorLogged } from "./rumors.ts";
import { breakPromise, hasIntent } from "./social.ts";
import { NAME, aff, bump, clamp, driftTrait, feel, grv, inner, logEvent, openCommitment, present, roll, setCooldown, cooling } from "./state.ts";
import type { Ctx } from "./state.ts";
import type { NpcId } from "./types.ts";

export interface Choice { action: ParsedAction; after?: () => Promise<void>; reason: string }

export async function ledgerRound(c: Ctx, order: NpcId[]): Promise<void> {
  for (const npc of order) {
    if (c.state.actors[npc].busy) continue;
    const ch = await choose(c, npc);
    let res = execLedger(c, npc, ch.action, { chronicle: ch.action.rule !== "stay" && ch.action.rule !== "go" });
    if (!res.ok) res = execLedger(c, npc, STAY, { chronicle: false });
    else if (ch.after) await ch.after();
  }
}

const WANDER_BASE: Record<NpcId, number> = { pierre: 0.03, marnie: 0.04, shane: 0, gus: 0, clint: 0.02, leah: 0.07, penny: 0.07, lewis: 0.07 };

async function choose(c: Ctx, npc: NpcId): Promise<Choice> {
  const st = c.state;
  const inv = c.social.invitations.find((v) => v.status === "accepted" && v.dueTick === st.tick && (v.from === npc || v.to === npc));
  if (inv) return { action: st.actors[npc].scene === inv.scene ? STAY : goTo(inv.scene), reason: "赴约" };
  const base = chooseNpcAction(st, npc, c.side.rng, { gusTreatedWeek: true });
  let a = base.action;
  let reason = base.reason;

  if (npc === "shane") {
    if (st.period === "morning") {
      const s = inner(c, "shane");
      const cut = c.social.npcs.marnie.shiftsCutUntilDay >= st.day;
      const markMiss = (why: string) => {
        s.missedShiftToday = true;
        s.ranchNeglectedToday = true;
        feel(c, "shane", { stress: 2, mood: -2 });
        logEvent(c, "shift_missed", ["shane", "marnie"], `谢恩今早没上工（${why}），牧场这一天少了照料。`, { outcome: why, valence: -0.4 });
      };
      if (a.rule === "ranch_shift" && cut) return { action: STAY, reason: "玛妮这两天没排他的班" };
      if (hasIntent(c, "shane", "avoid_marnie") && (a.rule === "ranch_shift" || a.rule === "go")) {
        markMiss("躲着玛妮");
        return { action: st.actors.shane.scene === "saloon" ? STAY : goTo("saloon"), reason: "躲着玛妮" };
      }
      if (a.rule === "ranch_shift") {
        const missP = clamp(0.05 * Math.max(0, s.drinkStreak - 1) + (50 - s.traits.reliability) / 400 + (hasIntent(c, "shane", "drown_sorrows") ? 0.08 : 0), 0, 0.42);
        if (s.drinkStreak >= 2 && roll(c) < missP) {
          markMiss(s.drinkStreak >= 4 ? "连着喝酒，起不来" : "宿醉");
          return { action: STAY, reason: "宿醉误工" };
        }
        s.workedToday = true;
        if (s.drinkStreak >= 2) {
          s.hungoverWorkToday = true;
          s.ranchNeglectedToday = true;
        }
      }
    }
    if (st.period === "evening" && a.rule === "buy" && a.args.item === "beer") return shaneDrinks(c, a);
  }

  if (npc === "marnie") {
    const due = openCommitment(c, "wage_due", "marnie", "shane");
    if (due && goldOf(st, "marnie") >= Number(due.detail.amount) && st.period !== "night") {
      const shaneAt = st.actors.shane.scene;
      if (st.actors.marnie.scene !== shaneAt) {
        return { action: goTo(shaneAt), reason: "去找谢恩补发工钱" };
      }
    }
    if (st.period === "morning" && st.actors.marnie.scene === "ranch" && a.rule === "stay") {
      const eggs = qtyOf(st, "marnie", "egg");
      if (eggs >= 4 && !cooling(c, "marnie", "egg_trip") && (goldOf(st, "marnie") < 650 || hasIntent(c, "marnie", "sell_eggs")) && roll(c) < (hasIntent(c, "marnie", "sell_eggs") ? 0.8 : 0.35)) {
        setCooldown(c, "marnie", "egg_trip", 12);
        return { action: goTo("store"), reason: "带蛋去杂货店" };
      }
    }
    if (st.actors.marnie.scene === "store" && qtyOf(st, "marnie", "egg") > 0 && (st.period === "morning" || st.period === "afternoon")) {
      const s = await trySell(c, "marnie", "egg", qtyOf(st, "marnie", "egg"));
      if (s) return s;
    }
    if (st.period === "evening" && a.rule === "go" && (hasIntent(c, "marnie", "watch_over_shane") || inner(c, "marnie").traits.worry > 70) && inner(c, "shane").drinkStreak >= 2 && st.actors.marnie.scene !== "saloon" && roll(c) < 0.6) {
      return { action: goTo("saloon"), reason: "不放心，去酒馆看看谢恩" };
    }
  }

  if (npc === "leah") {
    const ca = qtyOf(st, "leah", "wood_carving");
    if (ca > 0 && st.actors.leah.scene === "store" && (st.period === "morning" || st.period === "afternoon")) {
      const s = await trySell(c, "leah", "wood_carving", 1, true);
      if (s) return s;
      const mine = Object.values(st.offers).find((o) => o.from === "leah");
      if (mine && c.social.leahPrice < mine.askQty) return { action: { id: `revoke.${mine.id}`, rule: "revoke", args: { offerId: mine.id } }, reason: "降价重挂" };
    } else if (ca > 0 && st.actors.leah.scene === "square" && (st.period === "morning" || st.period === "afternoon") && !cooling(c, "leah", "sell_trip") && a.rule !== "offer" && a.rule !== "carve") {
      const w = (hasIntent(c, "leah", "sell_carvings") ? 0.7 : goldOf(st, "leah") < 120 ? 0.35 : 0.12);
      if (roll(c) < w) { setCooldown(c, "leah", "sell_trip", 8); return { action: goTo("store"), reason: "把木雕拿去杂货店" }; }
    }
    if (a.rule === "offer" && a.args.giveType === "wood_carving") {
      const buyers = (["lewis", "gus"] as NpcId[]).filter((b) => goldOf(st, b) >= c.social.leahPrice).sort((x, y) => aff(c, y, "leah") - aff(c, x, "leah"));
      const to = c.social.leahPrice < 100 && buyers[0] ? buyers[0] : "*";
      a = { id: `offer.wood_carving.gold.${c.social.leahPrice}`, rule: "offer", args: { giveType: "wood_carving", giveQty: 1, askType: "gold", askQty: c.social.leahPrice, to } };
      reason = `挂出木雕，${c.social.leahPrice} 金`;
    }
  }

  if (npc === "lewis" || npc === "gus") {
    const o = Object.values(st.offers).find((x) => x.from === "leah" && (x.to === npc || x.to === "*") && st.actors.leah.scene === st.actors[npc].scene && goldOf(st, npc) >= x.askQty);
    if (o && !cooling(c, npc, "accept_offer")) {
      setCooldown(c, npc, "accept_offer", 4);
      const p = clamp(0.25 + 0.4 * aff(c, npc, "leah") / 100 + (hasIntent(c, npc, "patronize_arts") ? 0.2 : 0) + (o!.askQty < 90 ? 0.15 : 0), 0.05, 0.9);
      const r = roll(c);
      if (r < p) {
        return { action: { id: `accept.${o!.id}`, rule: "accept", args: { offerId: o!.id } }, reason: "买下莉亚的木雕", after: async () => { feel(c, "leah", { mood: 5, stress: -3 }); logEvent(c, "art_bought", ["leah", npc], `${NAME(npc)}买下了莉亚的一件木雕。`, { p, roll: r, outcome: "bought", valence: 0.5 }); } };
      }
    }
  }

  // 溜达：人类行为里持续存在的随机性，由引擎的种子随机决定
  if ((a.rule === "stay" || a.rule === "go") && st.period !== "night") {
    const n = inner(c, npc);
    let w = WANDER_BASE[npc] * (0.6 + n.traits.sociability / 100);
    if (hasIntent(c, npc, "seek_company")) w *= 2;
    if (hasIntent(c, npc, "keep_to_self")) w *= 0.3;
    if (hasIntent(c, npc, "come_out_of_the_forge")) w *= 5;
    if (npc === "pierre" && st.period !== "afternoon") w = 0;
    if (roll(c) < w) {
      const opts = SCENES.filter((s) => s !== st.actors[npc].scene);
      const dest = opts[Math.floor(roll(c) * opts.length)] as SceneId;
      logEvent(c, "wander", [npc], `${NAME(npc)}没按平常的路线走，临时拐去了${SC[dest]}。`, { outcome: dest, memoryFor: [] });
      return { action: goTo(dest), reason: "临时溜达" };
    }
  }
  return { action: a, reason };
}
const SC: Record<string, string> = { farm: "农场", store: "杂货店", ranch: "牧场", saloon: "酒馆", forge: "铁匠铺", square: "广场" };

// 皮埃尔收货：按库存上限与现金决定，库存满了就拒
const STOCK_CAP: Record<string, number> = { egg: 8, wood_carving: 2 };
async function trySell(c: Ctx, seller: NpcId, item: "egg" | "wood_carving", qty: number, isLeah = false): Promise<Choice | null> {
  const st = c.state;
  if (st.actors.pierre.scene !== "store" || st.actors[seller].scene !== "store") return null;
  const price = SHOPS.pierre.buyFromPlayer[item] ?? 0;
  const room = (STOCK_CAP[item] ?? 99) - qtyOf(st, "pierre", item);
  const cash = Math.floor((goldOf(st, "pierre") - 300) / Math.max(1, price));
  const q = Math.min(qty, room, cash);
  const p = clamp(0.92 - 0.5 * grv(c, "pierre", seller) / 100 + (aff(c, "pierre", seller) - 20) / 400, 0.2, 0.97);
  const itemZh = item === "egg" ? "蛋" : "木雕";
  let r = 0;
  let accepted = q > 0;
  if (q > 0) {
    const dec = await resolveBinary(c, {
      npc: "pierre", trigger: "refuse_sale", pRule: p,
      question: `${NAME(seller)}带着${itemZh}来卖。库存还坐得下 ${room}，现金也还够。你收吗？`,
      yes: { id: "accept", label: "收货", consequence: "按店里的价钱买下" },
      no: { id: "refuse", label: "今天不收", consequence: "对方会不高兴，也可能跟人说" },
    });
    r = dec.roll;
    accepted = dec.yes;
  }
  if (!accepted) {
    const why = q <= 0 && room <= 0 ? "库房放不下了" : q <= 0 && cash <= 0 ? "现金吃紧" : "今天不想收";
    feel(c, seller, { mood: -4, stress: 3 });
    bump(c, seller, "pierre", { grv: 3 });
    c.social.sellRefusals[seller] = (c.social.sellRefusals[seller] ?? 0) + 1;
    logEvent(c, "sell_refused", [seller, "pierre"], `${NAME(seller)}带着${itemZh}去杂货店，皮埃尔${why}，没收。`, { p, roll: r, outcome: why, valence: -0.3 });
    const spec = { actors: [seller, "pierre" as const], scene: st.actors.pierre.scene, intendedPrivate: false, sourceKind: "sale_refused" };
    const bystanders = present(c, "pierre").filter((x) => x !== seller);
    registerSensitive(c, spec, bystanders);
    for (const w of bystanders) emitObservation(c, w, spec);
    if (roll(c) < 0.5 * (1 - inner(c, seller).traits.discretion / 100 + 0.3)) startRumorLogged(c, "pierre_refused_goods", "pierre", [seller], seller, false);
    if (isLeah) c.social.leahPrice = Math.max(60, c.social.leahPrice - 15);
    else setCooldown(c, seller, "egg_trip", 4);
    return null;
  }
  return {
    action: { id: `sell.pierre.${item}`, rule: "sell", args: { shop: "pierre", item, qty: q } }, reason: "卖给皮埃尔",
    after: async () => { bump(c, "pierre", seller, { aff: 1 }); bump(c, seller, "pierre", { aff: 1 }); logEvent(c, "goods_accepted", [seller, "pierre"], `${NAME(seller)}把${q}个${itemZh}卖给了皮埃尔，换回 ${q * price} 金。`, { p, roll: r, outcome: `${q}`, valence: 0.2, memoryFor: [] }); },
  };
}

// 谢恩傍晚买酒：承诺检查 → 格斯是否肯卖 → 买酒/违约
async function shaneDrinks(c: Ctx, buy: ParsedAction): Promise<Choice> {
  const st = c.state;
  const s = inner(c, "shane");
  const cm = openCommitment(c, "no_drink", "shane");
  let pending = false;
  if (cm && cm.detail.decided === undefined) {
    const prob = clamp(0.35 + 0.5 * s.traits.reliability / 100 + 0.15 * aff(c, "shane", cm.to) / 100 - 0.35 * s.stress / 100 - 0.04 * Math.min(s.drinkStreak, 8) - (s.mood < 30 ? 0.1 : 0) + (hasIntent(c, "shane", "dry_out") ? 0.12 : 0) - (hasIntent(c, "shane", "drown_sorrows") ? 0.15 : 0), 0.05, 0.92);
    const dec = await resolveBinary(c, {
      npc: "shane", trigger: "keep_promise", pRule: prob,
      question: `你答应过${NAME(cm.to)}今晚不喝。现在到了酒馆，你还守约吗？`,
      yes: { id: "keep", label: "忍住不买", consequence: "守住承诺，信任上升，但心里更闷" },
      no: { id: "break", label: "还是要买", consequence: "可能违约，也还要看老板肯不肯卖" },
    });
    const r = dec.roll;
    if (dec.yes) {
      cm.detail.decided = "kept"; cm.status = "kept";
      driftTrait(c, "shane", "reliability", 1.5);
      bump(c, cm.to, "shane", { trust: 3, aff: 1 });
      feel(c, "shane", { stress: 3, mood: -2 });
      logEvent(c, "promise_kept", ["shane", cm.to], `谢恩答应了${NAME(cm.to)}今晚不喝，真的忍住没买。`, { p: prob, roll: r, outcome: "kept", valence: 0.5 });
      return { action: STAY, reason: "忍着没买" };
    }
    pending = true;
  }
  const gusHere = present(c, "shane").includes("gus");
  if (gusHere) {
    let refuse = 0;
    const tab = openCommitment(c, "tab", "shane", "gus");
    if (tab && Number(tab.detail.overdueDays ?? 0) >= 1) refuse += 0.7;
    if (cm && cm.witnesses.includes("gus") && cm.detail.decided === undefined) refuse += 0.45;
    if (s.drinkStreak >= 6) refuse += 0.3;
    if (grv(c, "gus", "shane") >= 15 && s.drinkStreak >= 3) refuse += 0.15;
    refuse *= hasIntent(c, "gus", "keep_bar_lively") ? 0.7 : 1;
    refuse = Math.min(0.85, refuse);
    if (refuse > 0) {
      const decR = await resolveBinary(c, {
        npc: "gus", trigger: "refuse_sale", pRule: refuse,
        question: "谢恩要买啤酒。你这回还卖给他吗？",
        yes: { id: "refuse", label: "不卖", consequence: "他买不到酒，会不高兴" },
        no: { id: "sell", label: "还是卖", consequence: "照常做生意" },
      });
      const r = decR.roll;
      if (decR.yes) {
        feel(c, "shane", { stress: 5, mood: -5 });
        bump(c, "shane", "gus", { grv: 4 });
        logEvent(c, "sale_refused", ["gus", "shane"], `谢恩想买啤酒，格斯摇头没卖。`, { p: refuse, roll: r, outcome: tab ? "overdue_tab" : cm ? "promise" : "too_much", valence: -0.4 });
        const bystanders = present(c, "gus").filter((x) => x !== "shane");
        const spec = { actors: ["gus" as const, "shane" as const], scene: st.actors.gus.scene, intendedPrivate: false, sourceKind: "sale_refused" };
        registerSensitive(c, spec, bystanders);
        for (const w of bystanders) emitObservation(c, w, spec);
        const pt = clamp(0.35 + aff(c, "gus", "shane") / 200 - grv(c, "gus", "shane") / 200, 0.1, 0.8);
        if (qtyOf(st, "gus", "soup") > 0 && roll(c) < pt && execLedger(c, "gus", giftItem("shane", "soup")).ok) {
          bump(c, "shane", "gus", { trust: 1 });
          logEvent(c, "treat_given", ["gus", "shane"], `格斯不肯卖酒，却推了一碗汤给谢恩。`, { p: pt, outcome: "instead_of_beer", valence: 0.2 });
        }
        return { action: STAY, reason: "格斯不卖" };
      }
    }
  }
  let action = buy;
  const doubleP = clamp(0.28 + 0.07 * Math.min(s.drinkStreak, 6) + (s.stress >= 55 ? 0.15 : 0) + (hasIntent(c, "shane", "drown_sorrows") ? 0.2 : 0) - (hasIntent(c, "shane", "dry_out") ? 0.15 : 0), 0, 0.7);
  if (goldOf(st, "shane") >= 2 * Number(SHOPS.gus.sellToPlayer.beer ?? 40) && roll(c) < doubleP) {
    action = { ...buy, id: "buy.gus.beer", args: { ...buy.args, qty: 2 } };
  }
  return {
    action, reason: action.args.qty === 2 ? "心里堵，一口气要了两杯" : "买一杯啤酒",
    after: async () => {
      s.drankToday = true;
      if (pending && cm) await breakPromise(c, cm);
    },
  };
}

void preflight;
