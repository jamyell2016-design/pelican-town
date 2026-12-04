import type { ArcInstance, ArcRecord, ArcDef, ChronicleEntry, Incident, Memory, Belief, Id } from "./types.ts";

/** 事件总线上的全部事件。插件可以订阅，也可以通过 `custom` 发自己的事件。 */
export interface BusEvents {
  "sim:start": { day: number };
  "day:start": { day: number; headerNotes: string[] };
  "slot:start": { day: number; slot: number };
  "slot:end": { day: number; slot: number };
  "day:end": { day: number };
  "sim:end": { day: number };
  "action:performed": { incident: Incident; witnesses: Id[] };
  "memory:added": { who: Id; memory: Memory };
  "belief:formed": { who: Id; belief: Belief };
  "arc:started": { arc: ArcInstance; def: ArcDef };
  "beat:played": { arc: ArcInstance; beatId: Id; choice?: Id; lines: { speaker: Id; text: string }[] };
  "arc:ended": { record: ArcRecord };
  "emergent:promoted": { def: ArcDef; incident: Incident; score: number };
  "chronicle:entry": { entry: ChronicleEntry };
  custom: { name: string; data: unknown };
}

type Handler<T> = (payload: T) => void | Promise<void>;

export class EventBus {
  private handlers = new Map<keyof BusEvents, Handler<never>[]>();

  on<K extends keyof BusEvents>(event: K, handler: Handler<BusEvents[K]>): () => void {
    const list = this.handlers.get(event) ?? [];
    list.push(handler as Handler<never>);
    this.handlers.set(event, list);
    return () => {
      const l = this.handlers.get(event) ?? [];
      this.handlers.set(event, l.filter((h) => h !== (handler as Handler<never>)));
    };
  }

  /** 按订阅顺序依次 await，保证模拟可复现。 */
  async emit<K extends keyof BusEvents>(event: K, payload: BusEvents[K]): Promise<void> {
    for (const h of this.handlers.get(event) ?? []) await (h as Handler<BusEvents[K]>)(payload);
  }

  /** 同步发出；处理器返回的 Promise 不会被等待。用于在同步代码路径里（如效果执行）通知。 */
  emitSync<K extends keyof BusEvents>(event: K, payload: BusEvents[K]): void {
    for (const h of this.handlers.get(event) ?? []) void (h as Handler<BusEvents[K]>)(payload);
  }
}
