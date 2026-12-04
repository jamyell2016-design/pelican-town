/** 用引擎已抽好的 roll，从概率分布里采样。同分布 + 同 roll → 同结果。不使用模型给出的 choice 字段。 */

export function sampleFromProbabilities(ids: string[], probabilities: Record<string, number>, roll: number): string {
  if (ids.length === 0) throw new Error("sampleFromProbabilities: 没有可选项");
  const weights = ids.map((id) => Math.max(0, Number(probabilities[id] ?? 0) || 0));
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return ids[0]!;
  let x = roll * total;
  for (let i = 0; i < ids.length; i++) {
    x -= weights[i]!;
    if (x < 0) return ids[i]!;
  }
  return ids[ids.length - 1]!;
}

/** roll < probability 则为真。 */
export function samplePredicate(probability: number, roll: number): boolean {
  return roll < probability;
}

export function weightsToProbabilities(options: { id: string; weight: number }[]): Record<string, number> {
  const total = options.reduce((s, o) => s + Math.max(0, o.weight), 0);
  if (total <= 0) {
    const u = options.length ? 1 / options.length : 0;
    return Object.fromEntries(options.map((o) => [o.id, u]));
  }
  return Object.fromEntries(options.map((o) => [o.id, Math.max(0, o.weight) / total]));
}

export function normalizeProbabilities(ids: string[], raw: Record<string, number>): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const id of ids) {
    const v = raw[id];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
    out[id] = v;
  }
  const total = ids.reduce((s, id) => s + out[id]!, 0);
  if (total <= 0) return null;
  for (const id of ids) out[id] = out[id]! / total;
  return out;
}
