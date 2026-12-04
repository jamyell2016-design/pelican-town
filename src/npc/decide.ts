/** 决策入口：Jev（或其它分布客户端）给出概率，引擎用 roll 采样；失败则回退规则权重。 */
import { weightedPick } from "./mind.ts";
import { weightsToProbabilities } from "./sample.ts";
import { buildView, roll } from "./state.ts";
import type { Ctx } from "./state.ts";
import type { DecideOption, DecideRequest, DecideResponse, DecideTrigger, NpcId, NpcMind } from "./types.ts";

export function mindSamplesDistribution(mind: NpcMind): boolean {
  return mind.name === "JevMind";
}

export async function resolveDecision(c: Ctx, req: {
  trigger: DecideTrigger;
  npc: NpcId;
  question: string;
  options: DecideOption[];
  roll?: number;
  view?: DecideRequest["view"];
}): Promise<DecideResponse> {
  const rollV = req.roll ?? roll(c);
  const mem = req.view ? "" : await c.memory.summary(req.npc).catch(() => "");
  const view = req.view ?? buildView(c, req.npc, mem);
  const full: DecideRequest = { trigger: req.trigger, npc: req.npc, question: req.question, options: req.options, roll: rollV, view };
  const res = await c.mind.decide(full);
  if (req.options.some((o) => o.id === res.choice)) return res;
  const pick = weightedPick(req.options, rollV);
  return {
    choice: pick.id,
    reason: `${res.reason}（非法选项，回退规则）`,
    source: "fallback",
    probabilities: weightsToProbabilities(req.options),
  };
}

export async function resolveBinary(c: Ctx, opts: {
  npc: NpcId;
  trigger: DecideTrigger;
  question: string;
  pRule: number;
  yes: { id: string; label: string; consequence?: string };
  no: { id: string; label: string; consequence?: string };
}): Promise<{ yes: boolean; p: number; roll: number; source: string; choice: string }> {
  const r = roll(c);
  if (!mindSamplesDistribution(c.mind)) {
    return { yes: r < opts.pRule, p: opts.pRule, roll: r, source: "rule", choice: r < opts.pRule ? opts.yes.id : opts.no.id };
  }
  const options: DecideOption[] = [
    { id: opts.yes.id, label: opts.yes.label, consequence: opts.yes.consequence, weight: opts.pRule },
    { id: opts.no.id, label: opts.no.label, consequence: opts.no.consequence, weight: 1 - opts.pRule },
  ];
  const res = await resolveDecision(c, { trigger: opts.trigger, npc: opts.npc, question: opts.question, options, roll: r });
  const p = res.probabilities?.[opts.yes.id] ?? opts.pRule;
  return { yes: res.choice === opts.yes.id, p, roll: r, source: res.source, choice: res.choice };
}
