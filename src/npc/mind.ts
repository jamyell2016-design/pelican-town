/** RuleMind：纯规则、离线、确定性。所有测试和默认模拟都用它。 */
import type { DecideRequest, DecideResponse, NpcId, NpcMind, ReflectRequest, ReflectResponse, SpeakRequest } from "./types.ts";
import { weightsToProbabilities } from "./sample.ts";

export function weightedPick<T extends { weight: number }>(items: T[], roll: number): T {
  const total = items.reduce((s, o) => s + Math.max(0, o.weight), 0);
  if (total <= 0) return items[0]!;
  let x = roll * total;
  for (const it of items) {
    x -= Math.max(0, it.weight);
    if (x < 0) return it;
  }
  return items[items.length - 1]!;
}

const LINES: Record<string, string[]> = {
  persuade_accepted: ["「……行吧，今晚我不喝。」", "「知道了，别再念了，今晚不去。」"],
  persuade_refused: ["「别管我。」", "「我心里有数，你不用说了。」"],
  promise_kept: ["谢恩攥了攥口袋，没有去柜台。", "他在门口站了一会儿，转身走了。"],
  promise_broken: ["他避开了所有人的眼睛，还是把钱放在了柜台上。", "「……就这一杯。」"],
  sale_refused: ["格斯擦着杯子：「今天不卖给你了。」", "格斯摇摇头：「先把前面的清了再说。」"],
  tab_given: ["格斯叹了口气：「记账，明天一并算。」"],
  tab_repaid: ["谢恩把钱拍在柜台上：「欠的。」"],
  treat_given: ["格斯把一碗汤推了过去：「趁热。」"],
  secret_meeting: ["两人只是并肩站了一会儿，谁也没多说。"],
  secret_witnessed: ["路过的人愣了一下，装作什么也没看见。"],
  gossip: ["「你听说了吗……我也是听别人说的。」"],
  invite_accepted: ["「好，我到时候去。」"],
  invite_declined: ["「这次就算了吧。」"],
  sell_refused: ["皮埃尔推了推眼镜：「库房放不下了，下回吧。」"],
  apology_accepted: ["「……我知道了。起来吧。」"],
  apology_rejected: ["「现在还不是说话的时候。」"],
  denied_accepted: ["「……那就先按你说的。」"],
  denied_rejected: ["「嘴上那么说，我心里还是有数。」"],
  came_clean: ["「我听着。这事我不会拿去说。」"],
  come_clean_refused: ["「你忽然这么说，我接不住。」"],
  help_accepted: ["「行，我帮你看着。」"],
  help_refused: ["「这回真帮不上，不是不愿。」"],
  covered: ["「你放心，我不会跟着传。」"],
  cover_declined: ["「你的好意我领了，不过不必。」"],
  covered_for: ["「别把话说得那么难听，未必是那样。」"],
  cover_failed: ["「你不用说情，我有自己的判断。」"],
  distanced: ["「最近少来往吧，对谁都好。」"],
  reconciled: ["「过节就到这儿。以后还是照常。」"],
  reconcile_refused: ["「现在还早，过些日子再说。」"],
};

export class RuleMind implements NpcMind {
  readonly name = "RuleMind";
  decide(req: DecideRequest): Promise<DecideResponse> {
    const pick = req.options.length ? pickWeighted(req.options, req.roll) : undefined;
    if (!pick) return Promise.resolve({ choice: "", reason: "没有可选项", source: "rule" });
    const probabilities = weightsToProbabilities(req.options);
    return Promise.resolve({ choice: pick.id, reason: `规则权重抽样（${pick.label}，权重 ${pick.weight.toFixed(2)}）`, source: "rule", probabilities });
  }
  reflect(req: ReflectRequest): Promise<ReflectResponse> {
    const n = req.dayEvents.length;
    const notes = n === 0 ? "今天平平常常，没什么特别的事。" : `今天发生了 ${n} 件值得记的事：\n` + req.dayEvents.map((e) => `- ${e}`).join("\n");
    return Promise.resolve({ notes, selfImage: ruleSelfImage(req), source: "rule" });
  }
  speak(req: SpeakRequest): Promise<string> {
    const arr = LINES[req.event.kind];
    if (!arr) return Promise.resolve("");
    return Promise.resolve(arr[Math.min(arr.length - 1, Math.floor(req.roll * arr.length))]!);
  }
}

function pickWeighted<T extends { weight: number }>(items: T[], roll: number): T {
  return weightedPick(items, roll);
}

/** 自我认知会随状态演变（规则版）。 */
function ruleSelfImage(req: ReflectRequest): string | undefined {
  const v = req.view;
  const t = v.self.traits;
  const parts: string[] = [];
  if (v.self.stress >= 70) parts.push("最近压力很大，常觉得喘不过气");
  else if (v.self.stress <= 25) parts.push("最近心里比较踏实");
  if (v.self.mood <= 30) parts.push("情绪低落");
  if (t.reliability <= 30) parts.push("我知道自己说话不太算数");
  const grudges = v.relationships.filter((r) => r.grievance >= 25).map((r) => r.other);
  if (grudges.length) parts.push(`对 ${grudges.join("、")} 心里有疙瘩`);
  const kept = v.relationships.filter((r) => r.trust >= 70).map((r) => r.other);
  if (kept.length) parts.push(`信得过 ${kept.join("、")}`);
  if (parts.length === 0) return undefined;
  return `${v.self.name}：${parts.join("；")}。`;
}

export const DEFAULT_MIND = new RuleMind();
export type { NpcId };

/** 决策走规则权重抽样（不用 Jev / 决策模型）；台词和夜间回顾交给 textMind（例如 CursorSdkMind）。 */
export class WeightedMind implements NpcMind {
  readonly name = "WeightedMind";
  private decideMind: NpcMind;
  private text: NpcMind;
  constructor(opts: { textMind?: NpcMind; decideMind?: NpcMind } = {}) {
    this.decideMind = opts.decideMind ?? new RuleMind();
    this.text = opts.textMind ?? this.decideMind;
  }
  /** 透传台词侧的调用日志（CursorSdkMind.calls）；纯规则时为空数组。 */
  get calls(): unknown[] {
    const t = this.text as NpcMind & { calls?: unknown[] };
    return t.calls ?? [];
  }
  decide(req: DecideRequest): Promise<DecideResponse> {
    return this.decideMind.decide(req);
  }
  reflect(req: ReflectRequest): Promise<ReflectResponse> {
    return this.text.reflect(req);
  }
  speak(req: SpeakRequest): Promise<string> {
    return this.text.speak(req);
  }
  async close(): Promise<void> {
    await this.text.close?.();
    if (this.decideMind !== this.text) await this.decideMind.close?.();
  }
  stats() {
    return { name: this.name, decide: "rule-weights", text: this.text.stats?.() };
  }
}
