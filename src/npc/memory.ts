/** 记忆接口的两个实现。以后换成图谱，只需实现 MemoryStore；“文档”这个细节全封在 MarkdownMemoryStore 里。 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { MemoryEntry, MemoryStore, NpcId } from "./types.ts";
import { PERSONAS, RELATIONS, NAME, periodZh } from "./state.ts";

export class InMemoryStore implements MemoryStore {
  readonly kind = "in-memory";
  private data = new Map<NpcId, { lines: string[]; notes: string[]; selfImage?: string; rels?: string }>();
  private get(npc: NpcId) {
    let d = this.data.get(npc);
    if (!d) { d = { lines: [], notes: [] }; this.data.set(npc, d); }
    return d;
  }
  async init(npc: NpcId): Promise<void> { this.get(npc); }
  async summary(npc: NpcId): Promise<string> {
    const d = this.get(npc);
    return [...d.notes.slice(-3), ...d.lines.slice(-6)].join("\n");
  }
  async retrieveByRelation(npc: NpcId, other: NpcId, limit: number): Promise<string[]> {
    return this.get(npc).lines.filter((l) => l.includes(NAME(other))).slice(-limit);
  }
  async append(npc: NpcId, e: MemoryEntry): Promise<void> {
    this.get(npc).lines.push(`第${e.day}天${periodZh(e.period)}：${e.text}`);
  }
  async consolidate(npc: NpcId, day: number, digest: string, selfImage?: string): Promise<void> {
    const d = this.get(npc);
    if (digest) d.notes.push(`第${day}天回顾：${digest.split("\n")[0]}`);
    if (selfImage) d.selfImage = selfImage;
  }
  async syncRelationships(npc: NpcId, text: string): Promise<void> { this.get(npc).rels = text; }
  workdir(): undefined { return undefined; }
}

const ENGINE_H = "## 引擎记录（引擎追加，只记事实；你可以整理，但事实以引擎传给你的 JSON 为准）";
const NOTES_H = "## 私人笔记（你可以随意改写）";
const SELF_H = "## 自我认知（你可以更新，它会随经历演变）";
const KEEP_ENGINE_LINES = 60;

export class MarkdownMemoryStore implements MemoryStore {
  readonly kind = "markdown";
  constructor(readonly root: string) {}
  workdir(npc: NpcId): string { return path.join(this.root, npc); }
  fingerprint(npc: NpcId): string {
    const h = crypto.createHash("sha1");
    for (const f of ["profile.md", "relationships.md", "memories.md"]) {
      const p = this.f(npc, f);
      h.update(fs.existsSync(p) ? fs.readFileSync(p) : "");
    }
    return h.digest("hex").slice(0, 12);
  }
  private f(npc: NpcId, file: string): string { return path.join(this.workdir(npc), file); }

  async init(npc: NpcId, seed?: { profile: string; relationships: string }): Promise<void> {
    fs.mkdirSync(this.workdir(npc), { recursive: true });
    const s = seed ?? { profile: initialProfile(npc), relationships: initialRelationships(npc) };
    if (!fs.existsSync(this.f(npc, "profile.md"))) fs.writeFileSync(this.f(npc, "profile.md"), s.profile, "utf8");
    if (!fs.existsSync(this.f(npc, "relationships.md"))) fs.writeFileSync(this.f(npc, "relationships.md"), s.relationships, "utf8");
    if (!fs.existsSync(this.f(npc, "memories.md"))) fs.writeFileSync(this.f(npc, "memories.md"), `# ${NAME(npc)} 的记忆\n\n${ENGINE_H}\n\n${NOTES_H}\n\n（还没有笔记）\n`, "utf8");
  }
  private readMem(npc: NpcId): { engine: string[]; notes: string } {
    const raw = fs.readFileSync(this.f(npc, "memories.md"), "utf8");
    const i = raw.indexOf(ENGINE_H);
    const j = raw.indexOf(NOTES_H);
    if (i < 0 || j < 0 || j < i) {
      // 智能体把结构改乱了：保留其全文为笔记，引擎重新起一段
      return { engine: [], notes: raw };
    }
    const engine = raw.slice(i + ENGINE_H.length, j).split("\n").map((l) => l.trim()).filter((l) => l.startsWith("- "));
    const notes = raw.slice(j + NOTES_H.length).trim();
    return { engine, notes };
  }
  private writeMem(npc: NpcId, engine: string[], notes: string): void {
    const body = `# ${NAME(npc)} 的记忆\n\n${ENGINE_H}\n\n${engine.slice(-KEEP_ENGINE_LINES).join("\n")}\n\n${NOTES_H}\n\n${notes}\n`;
    fs.writeFileSync(this.f(npc, "memories.md"), body, "utf8");
  }
  async summary(npc: NpcId): Promise<string> {
    const m = this.readMem(npc);
    const text = `${m.notes.slice(-700)}\n最近记录：\n${m.engine.slice(-6).join("\n")}`;
    return text.slice(-1200);
  }
  async retrieveByRelation(npc: NpcId, other: NpcId, limit: number): Promise<string[]> {
    const m = this.readMem(npc);
    return m.engine.filter((l) => l.includes(NAME(other))).slice(-limit);
  }
  async append(npc: NpcId, e: MemoryEntry): Promise<void> {
    const m = this.readMem(npc);
    m.engine.push(`- 第${e.day}天${periodZh(e.period)}：${e.text}`);
    this.writeMem(npc, m.engine, m.notes);
  }
  async consolidate(npc: NpcId, day: number, digest: string, selfImage?: string): Promise<void> {
    if (digest) {
      const m = this.readMem(npc);
      const lines = m.notes.split("\n").filter((l) => l.trim() && !l.startsWith("（还没有"));
      lines.push(`- 第${day}天回顾：${digest.split("\n")[0]}`);
      this.writeMem(npc, m.engine, lines.slice(-12).join("\n"));
    }
    if (selfImage) {
      const p = fs.readFileSync(this.f(npc, "profile.md"), "utf8");
      const i = p.indexOf(SELF_H);
      const head = i >= 0 ? p.slice(0, i) : p + "\n";
      fs.writeFileSync(this.f(npc, "profile.md"), `${head}${SELF_H}\n\n${selfImage}\n`, "utf8");
    }
  }
  async syncRelationships(npc: NpcId, text: string): Promise<void> {
    const raw = fs.readFileSync(this.f(npc, "relationships.md"), "utf8");
    const mark = "## 当前看法（引擎每夜刷新数值；备注部分你可以补充）";
    const i = raw.indexOf(mark);
    const head = i >= 0 ? raw.slice(0, i) : raw + "\n";
    fs.writeFileSync(this.f(npc, "relationships.md"), `${head}${mark}\n\n${text}\n`, "utf8");
  }
}

export function initialProfile(npc: NpcId): string {
  const p = PERSONAS[npc];
  const t = p.traits;
  return `# ${p.name} — 档案\n\n## 基础设定（引擎来源，不要改）\n\n- 身份：${p.role}\n- 简介：${p.bio}\n- 特质起点（0-100）：守信 ${t.reliability}，面子 ${t.pride}，爱社交 ${t.sociability}，守口 ${t.discretion}，操心 ${t.worry}\n- 目标：${p.goals.join("、")}\n\n${SELF_H}\n\n${p.bio}\n`;
}

export function initialRelationships(npc: NpcId): string {
  const rows = RELATIONS.filter((r) => r.from === npc);
  const lines = rows.map((r) => `- 我眼中的 ${NAME(r.to)}：${r.type}。${r.background}（好感 ${r.affection}，信任 ${r.trust}，怨气 ${r.grievance}；出处：${r.source}）`);
  return `# ${NAME(npc)} 的关系\n\n## 基础设定（引擎来源，不要改）\n\n${lines.join("\n")}\n\n## 当前看法（引擎每夜刷新数值；备注部分你可以补充）\n\n（第 1 天，数值同基础设定）\n`;
}
