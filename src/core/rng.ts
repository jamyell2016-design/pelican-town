/** 可序列化的种子随机数（mulberry32）。状态就是一个 32 位整数，存在 WorldState.rng 里。 */
export function nextRandom(state: number): { value: number; state: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: next };
}

export function seedState(seed: number): number {
  let s = (seed ^ 0x9e3779b9) | 0;
  for (let i = 0; i < 4; i++) s = nextRandom(s).state;
  return s;
}

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  weighted<T>(items: readonly T[], weight: (item: T) => number): T | undefined;
}

/** 绑定到某个持有 rng 状态的对象上，每次取数都写回。 */
export function rngOf(holder: { rng: number }): Rng {
  const next = (): number => {
    const r = nextRandom(holder.rng);
    holder.rng = r.state;
    return r.value;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length)]!,
    weighted: (items, weight) => {
      const ws = items.map((i) => Math.max(0, weight(i)));
      const total = ws.reduce((a, b) => a + b, 0);
      if (total <= 0 || items.length === 0) return undefined;
      let x = next() * total;
      for (let i = 0; i < items.length; i++) {
        x -= ws[i]!;
        if (x < 0) return items[i];
      }
      return items[items.length - 1];
    },
  };
}
