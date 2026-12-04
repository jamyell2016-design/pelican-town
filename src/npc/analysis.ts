import { NPCS } from "../types.ts";
import type { SimResult } from "./sim.ts";
import { NAME, RELATIONS } from "./state.ts";
import type { SocialEvent } from "./types.ts";

export const BEHAVIORS: { n: number; name: string; kinds: string[] }[] = [
  { n: 1, name: "劝说", kinds: ["persuade_accepted", "persuade_refused"] },
  { n: 2, name: "承诺与违约", kinds: ["promise_kept", "promise_broken", "apology_accepted", "apology_rejected"] },
  { n: 3, name: "拒卖与记账", kinds: ["sale_refused", "tab_given", "tab_refused", "tab_repaid", "tab_defaulted"] },
  { n: 4, name: "秘密约会与撞见", kinds: ["meeting_arranged", "meeting_declined", "meeting_missed", "secret_meeting", "secret_witnessed", "secret_promised", "secret_refused"] },
  { n: 5, name: "收货/拒收/降价换人", kinds: ["goods_accepted", "sell_refused", "art_bought"] },
  { n: 6, name: "发不出工钱/减班/蹭汤", kinds: ["shifts_cut", "shifts_resumed", "shift_missed", "ranch_neglected", "wage_unpaid", "wage_paid_late", "treat_given", "ask_treat_given", "ask_treat_refused"] },
  { n: 7, name: "邀请/接受/拒绝", kinds: ["invite_accepted", "invite_declined", "invite_missed", "exhibit_attended", "drink_together", "lesson_taken"] },
  { n: 8, name: "传话与流言", kinds: ["rumor_started", "gossip", "rumor_reached_subject", "betrayed_reaction", "confronted"] },
];
export const ALL_KINDS: string[] = [...new Set(BEHAVIORS.flatMap((b) => b.kinds).concat(["wander", "drinking_streak"]))];

export function countKinds(events: SocialEvent[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of events) out[e.kind] = (out[e.kind] ?? 0) + 1;
  return out;
}

export interface Repetition { signature: string; count: number; days: number[]; maxConsecutiveDays: number }
export function repetition(events: SocialEvent[]): Repetition[] {
  const by = new Map<string, number[]>();
  for (const e of events) {
    if (e.kind === "wander" || e.kind === "gossip" || e.kind === "drinking_streak") continue;
    const sig = `${e.kind}:${[...e.actors].sort().join("+")}`;
    (by.get(sig) ?? by.set(sig, []).get(sig)!).push(e.day);
  }
  const out: Repetition[] = [];
  for (const [signature, days] of by) {
    const ds = [...new Set(days)].sort((a, b) => a - b);
    let best = 1, cur = 1;
    for (let i = 1; i < ds.length; i++) { cur = ds[i] === ds[i - 1]! + 1 ? cur + 1 : 1; best = Math.max(best, cur); }
    out.push({ signature, count: days.length, days: ds, maxConsecutiveDays: ds.length ? best : 0 });
  }
  return out.sort((a, b) => b.count - a.count);
}

/** 借还式死循环：同一对人 赊账→还账→再赊账 的循环次数。 */
export function loanLoops(events: SocialEvent[]): { pair: string; cycles: number }[] {
  const cycles = new Map<string, number>();
  const open = new Set<string>();
  for (const e of events) {
    const pair = [...e.actors].sort().join("+");
    if (e.kind === "tab_given") open.add(pair);
    if (e.kind === "tab_repaid" && open.has(pair)) { open.delete(pair); cycles.set(pair, (cycles.get(pair) ?? 0) + 1); }
  }
  return [...cycles].map(([pair, cycles]) => ({ pair, cycles }));
}

export function npcNpcLedger(r: SimResult): { gifts: number; offersAccepted: number; sells: number; tutors: number; pairsGifted: Record<string, number> } {
  let gifts = 0, offersAccepted = 0, sells = 0, tutors = 0;
  const pairs: Record<string, number> = {};
  for (const e of r.ledger) {
    if (e.type !== "txn") continue;
    if (e.rule === "gift") { gifts++; const k = `${e.actor}→${String(e.args.target)}:${String(e.args.item)}`; pairs[k] = (pairs[k] ?? 0) + 1; }
    if (e.rule === "accept") offersAccepted++;
    if (e.rule === "sell") sells++;
    if (e.rule === "tutor") tutors++;
  }
  return { gifts, offersAccepted, sells, tutors, pairsGifted: pairs };
}

export function relCurves(r: SimResult, topN = 12): string {
  const keys = RELATIONS.map((x) => `${x.from}>${x.to}`);
  const rows = keys.map((k) => {
    const series = r.snaps.map((s) => s.rel[k]!);
    const rng = (i: number) => Math.max(...series.map((x) => x[i]!)) - Math.min(...series.map((x) => x[i]!));
    return { k, series, spread: rng(0) + rng(1) + rng(2) };
  }).sort((a, b) => b.spread - a.spread).slice(0, topN);
  const head = `| 关系(from>to) | 指标 | ${r.snaps.map((s) => `D${s.day}`).join(" | ")} |\n|---|---|${r.snaps.map(() => "---").join("|")}|`;
  const lines: string[] = [];
  for (const row of rows) {
    const [a, b] = row.k.split(">") as [string, string];
    const nm = `${NAME(a)}→${NAME(b)}`;
    lines.push(`| ${nm} | 好感 | ${row.series.map((x) => x[0]).join(" | ")} |`);
    lines.push(`| | 信任 | ${row.series.map((x) => x[1]).join(" | ")} |`);
    lines.push(`| | 怨气 | ${row.series.map((x) => x[2]).join(" | ")} |`);
  }
  return `${head}\n${lines.join("\n")}`;
}

export function npcCurves(r: SimResult): string {
  const head = `| NPC | 指标 | ${r.snaps.map((s) => `D${s.day}`).join(" | ")} |\n|---|---|${r.snaps.map(() => "---").join("|")}|`;
  const lines: string[] = [];
  for (const id of NPCS) {
    lines.push(`| ${NAME(id)} | 心情 | ${r.snaps.map((s) => s.npc[id]!.mood).join(" | ")} |`);
    lines.push(`| | 压力 | ${r.snaps.map((s) => s.npc[id]!.stress).join(" | ")} |`);
    if (id === "shane" || id === "lewis") lines.push(`| | 守信(特质) | ${r.snaps.map((s) => s.npc[id]!.reliability).join(" | ")} |`);
    lines.push(`| | 金币 | ${r.snaps.map((s) => s.npc[id]!.gold).join(" | ")} |`);
  }
  return `${head}\n${lines.join("\n")}`;
}

export function chronicleText(events: SocialEvent[], skip: string[] = ["wander", "gossip"]): string {
  return events.filter((e) => !skip.includes(e.kind)).map((e) => `- D${e.day} ${e.period} 〔${e.kind}〕${e.text}${e.p !== undefined ? ` (p=${e.p}, roll=${e.roll})` : ""}${e.line ? ` ${e.line}` : ""}`).join("\n");
}

export interface MultiSeed { seeds: number[]; perKind: Record<string, { mean: number; min: number; max: number; seedsHit: number }>; neverTriggered: string[]; loopSeeds: number[]; maxConsec: number }
export function aggregate(results: SimResult[]): MultiSeed {
  const per: Record<string, number[]> = {};
  for (const k of ALL_KINDS) per[k] = [];
  const loopSeeds: number[] = [];
  let maxConsec = 0;
  for (const r of results) {
    const c = countKinds(r.social!.events);
    for (const k of ALL_KINDS) per[k]!.push(c[k] ?? 0);
    if (loanLoops(r.social!.events).some((l) => l.cycles >= 3)) loopSeeds.push(r.seed);
    maxConsec = Math.max(maxConsec, ...repetition(r.social!.events).map((x) => x.maxConsecutiveDays));
  }
  const perKind: MultiSeed["perKind"] = {};
  for (const [k, v] of Object.entries(per)) perKind[k] = { mean: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v), seedsHit: v.filter((x) => x > 0).length };
  return { seeds: results.map((r) => r.seed), perKind, neverTriggered: ALL_KINDS.filter((k) => per[k]!.every((x) => x === 0)), loopSeeds, maxConsec };
}

export function renderReportMd(opts: { days: number; social: SimResult[]; legacy: SimResult[] }): string {
  const agg = aggregate(opts.social);
  const first = opts.social[0]!;
  const out: string[] = [];
  out.push(`# 鹈鹕镇 NPC 两周模拟报告（${opts.days} 天，种子 ${agg.seeds.join(",")}，无玩家，RuleMind）\n`);
  out.push(`> 全部数字来自 \`pnpm sim\` 的真实运行；种子固定可复现。金币守恒：${opts.social.every((r) => r.goldConserved) ? "每次运行都守恒" : "有运行不守恒！"}。\n`);
  out.push(`## 1. 新行为是否触发（${agg.seeds.length} 个种子；括号为触发的种子数）\n`);
  out.push(`| # | 行为 | 事件类型 | 平均次数/次运行 | 最小–最大 | 触发种子数 |\n|---|---|---|---|---|---|`);
  for (const b of BEHAVIORS) for (const k of b.kinds) {
    const p = agg.perKind[k]!;
    out.push(`| ${b.n} | ${b.name} | ${k} | ${p.mean.toFixed(1)} | ${p.min}–${p.max} | ${p.seedsHit}/${agg.seeds.length} |`);
  }
  const extra = ["wander", "drinking_streak"].map((k) => `${k}: 平均 ${agg.perKind[k]!.mean.toFixed(1)}`).join("；");
  out.push(`\n其他：${extra}\n`);
  out.push(`**所有种子里一次都没触发的事件类型**：${agg.neverTriggered.length ? agg.neverTriggered.join("、") : "无"}\n`);
  out.push(`## 2. 重复与死循环检测\n`);
  out.push(`- 借还式循环（同一对人 赊账→还账 ≥3 轮）出现的种子：${agg.loopSeeds.length ? agg.loopSeeds.join(",") : "无"}`);
  out.push(`- 同一类事件（同参与者）在连续天数里最长连续出现：${agg.maxConsec} 天（所有种子的最大值）\n`);
  const rep = repetition(first.social!.events).slice(0, 8);
  out.push(`种子 ${first.seed} 里重复最多的事件签名：\n`);
  out.push(`| 签名 | 次数 | 出现的天 | 最长连续天 |\n|---|---|---|---|`);
  for (const r of rep) out.push(`| ${r.signature} | ${r.count} | ${r.days.join(",")} | ${r.maxConsecutiveDays} |`);
  out.push(`\n## 3. 对比：只有现有 if-then vs 加上新行为\n`);
  const L = opts.legacy.map((r) => npcNpcLedger(r));
  const S = opts.social.map((r) => npcNpcLedger(r));
  const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
  const distinctKinds = (rs: SimResult[]) => avg(rs.map((r) => new Set(r.social ? r.social.events.map((e) => e.kind) : []).size));
  out.push(`| 指标（每次运行平均） | 只有 if-then | 加新行为 |\n|---|---|---|`);
  out.push(`| NPC 之间的送礼（账本 gift） | ${avg(L.map((x) => x.gifts))} | ${avg(S.map((x) => x.gifts))} |`);
  out.push(`| 接受报价（accept） | ${avg(L.map((x) => x.offersAccepted))} | ${avg(S.map((x) => x.offersAccepted))} |`);
  out.push(`| 卖给皮埃尔（sell） | ${avg(L.map((x) => x.sells))} | ${avg(S.map((x) => x.sells))} |`);
  out.push(`| 上课（tutor） | ${avg(L.map((x) => x.tutors))} | ${avg(S.map((x) => x.tutors))} |`);
  out.push(`| 社交事件总数（不含溜达/传话） | 0 | ${avg(opts.social.map((r) => r.social!.events.filter((e) => e.kind !== "wander" && e.kind !== "gossip").length))} |`);
  out.push(`| 出现过的事件类型数 | 0 | ${distinctKinds(opts.social)} |`);
  const flows = (rs: SimResult[]) => NPCS.map((id) => `${NAME(id)} ${avg(rs.map((r) => r.snaps[r.snaps.length - 1]!.npc[id]!.gold))}`).join("，");
  out.push(`\n第 ${opts.days} 天结束时的金币（平均）：\n- 只有 if-then：${flows(opts.legacy)}\n- 加新行为：${flows(opts.social)}\n`);
  out.push(`## 4. 种子 ${first.seed} 的大事记（不含溜达和传话）\n`);
  out.push(chronicleText(first.social!.events));
  const gos = first.social!.events.filter((e) => e.kind === "gossip");
  out.push(`\n传话 ${gos.length} 次：\n` + gos.slice(0, 10).map((e) => `- D${e.day} ${e.text}`).join("\n"));
  out.push(`\n## 5. 种子 ${first.seed} 的关系变化曲线（好感/信任/怨气，按天末）\n`);
  out.push(relCurves(first));
  out.push(`\n## 6. 种子 ${first.seed} 的心情/压力/特质/金币\n`);
  out.push(npcCurves(first));
  const ints: Record<string, Record<string, number>> = {};
  for (const r of opts.social) for (const [k, v] of Object.entries(r.ctx.social.npcs)) { if (v.intent) { (ints[k] ??= {})[v.intent.id] = (ints[k]![v.intent.id] ?? 0) + 1; } }
  void ints;
  return out.join("\n") + "\n";
}
