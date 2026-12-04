/** 通用注册表：内容（角色、行动、剧情弧……）和代码扩展点（条件算子、效果算子、provider……）都用它。 */
export class Registry<T> {
  private items = new Map<string, { value: T; source: string }>();

  constructor(readonly kind: string) {}

  /** 同 id 后注册的覆盖先注册的（内容包按加载顺序覆盖），`source` 记录来自哪个包或插件。 */
  register(id: string, value: T, source = "core"): void {
    this.items.set(id, { value, source });
  }

  /** 只允许注册一次；用于代码扩展点，防止两个插件悄悄互相覆盖。 */
  registerUnique(id: string, value: T, source = "core"): void {
    const prev = this.items.get(id);
    if (prev) throw new Error(`${this.kind} "${id}" 已由 ${prev.source} 注册，${source} 不能重复注册`);
    this.register(id, value, source);
  }

  remove(id: string): void {
    this.items.delete(id);
  }

  get(id: string): T | undefined {
    return this.items.get(id)?.value;
  }

  require(id: string): T {
    const v = this.get(id);
    if (v === undefined) throw new Error(`未知的${this.kind}：${id}`);
    return v;
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  sourceOf(id: string): string | undefined {
    return this.items.get(id)?.source;
  }

  ids(): string[] {
    return [...this.items.keys()];
  }

  values(): T[] {
    return [...this.items.values()].map((e) => e.value);
  }

  entries(): [string, T][] {
    return [...this.items.entries()].map(([k, e]) => [k, e.value]);
  }

  get size(): number {
    return this.items.size;
  }
}
