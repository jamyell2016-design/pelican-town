/**
 * 人格 Agent：在导演给定的节拍契约（BeatContract）内即兴台词并做小选择。
 * 只能从契约给出的选项里选、只能让契约里的角色说话；不合法或无 LLM 时用模板结果。
 * 状态增量由选项的 effects 决定（内容里写死的范围），Agent 不能自行新增事实。
 */
import type { Sim } from "../core/plugin.ts";
import type { Id } from "../core/types.ts";

export interface Line {
  speaker: Id;
  text: string;
}

export interface ContractParticipant {
  id: Id;
  name: string;
  arcRole: string;
  bio: string;
  tone: string;
  catchphrases: string[];
  samples: string[];
  mood: number;
  memories: string[];
  relations: string[];
}

export interface BeatContract {
  arcTitle: string;
  beatTitle: string;
  mustHappen: string;
  location: string;
  participants: ContractParticipant[];
  chooser?: Id;
  options?: { id: Id; label: string; p: number }[];
  maxLines: number;
}

export interface Improvisation {
  choice?: Id;
  lines: Line[];
  source: string;
}

export interface ArcDraft {
  title: string;
  beats: string[];
}

export interface Improviser {
  improvise(sim: Sim, contract: BeatContract, fallback: Improvisation): Promise<Improvisation>;
  /** 涌现晋升时润色新剧情弧的标题和节拍描述；返回 null 则沿用模板。 */
  draftArc(sim: Sim, draft: ArcDraft, context: string): Promise<ArcDraft | null>;
}

const SYSTEM = [
  "你是一个小镇角色扮演写手，为一段剧情节拍写中文台词。",
  "硬规则：只能让契约里列出的角色说话；必须体现 mustHappen；如果有 options，choice 必须是其中一个 id，",
  "按选择者的性格、记忆和关系来选；不得引入契约外的新人物、地点或重大事实；每句不超过 60 字。",
  '只输出 JSON：{"choice": "<选项id或省略>", "lines": [{"speaker": "<角色id>", "text": "<台词>"}]}',
].join("\n");

export class PersonaImproviser implements Improviser {
  async improvise(sim: Sim, contract: BeatContract, fallback: Improvisation): Promise<Improvisation> {
    if (!sim.llm.enabled) return fallback;
    const ids = new Set(contract.participants.map((p) => p.id));
    const optionIds = new Set((contract.options ?? []).map((o) => o.id));
    const res = await sim.llm.json<{ choice?: string; lines: Line[] }>(
      {
        purpose: "beat",
        system: SYSTEM,
        prompt: `为下面的节拍写 1–${contract.maxLines} 句台词。\n<<<CONTRACT\n${JSON.stringify(contract, null, 1)}\nCONTRACT>>>`,
      },
      (v) => {
        const o = v as { choice?: unknown; lines?: unknown };
        if (!Array.isArray(o.lines) || o.lines.length === 0) return "lines 为空";
        if (o.lines.length > contract.maxLines) return "台词太多";
        for (const l of o.lines as Line[]) {
          if (!ids.has(l?.speaker)) return `契约外的说话人：${String(l?.speaker)}`;
          if (typeof l.text !== "string" || l.text.length === 0 || l.text.length > 120) return "台词长度不合法";
        }
        if (optionIds.size > 0 && !optionIds.has(String(o.choice))) return `选项不在契约内：${String(o.choice)}`;
        return null;
      },
    );
    if (!res) return fallback;
    return { choice: optionIds.size > 0 ? res.data.choice : undefined, lines: res.data.lines, source: res.provider };
  }

  async draftArc(sim: Sim, draft: ArcDraft, context: string): Promise<ArcDraft | null> {
    if (!sim.llm.enabled) return null;
    const res = await sim.llm.json<ArcDraft>(
      {
        purpose: "emergent",
        system: "你是小镇剧情编辑。把一件自发事件改写成一条短剧情弧：给出标题和每个节拍一句话描述，节拍数量与草稿相同，不得引入新人物。只输出 JSON：{\"title\": \"…\", \"beats\": [\"…\"]}",
        prompt: `事件：${context}\n<<<CONTRACT\n${JSON.stringify({ mustHappen: context, participants: [], draft })}\nCONTRACT>>>`,
      },
      (v) => {
        const o = v as ArcDraft;
        if (typeof o.title !== "string" || !o.title) return "缺标题";
        if (!Array.isArray(o.beats) || o.beats.length !== draft.beats.length) return "节拍数量不符";
        return null;
      },
    );
    return res?.data ?? null;
  }
}
