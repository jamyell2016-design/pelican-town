/** NPC 社交层类型。社交状态与账本分开存放：义务/秘密/心情/流言都不进守恒账本。 */
import type { ActorId, Period, SceneId } from "../types.ts";

export type NpcId = Exclude<ActorId, "farmer">;

export interface Traits {
  reliability: number; // 守信
  pride: number; // 面子/自尊
  sociability: number; // 爱社交
  discretion: number; // 守口如瓶
  worry: number; // 操心程度
}

export interface NpcInner {
  mood: number; // 0-100
  stress: number; // 0-100
  traits: Traits;
  baseTraits: Traits;
  baseMood: number;
  baseStress: number;
  /** 谢恩的连续饮酒天数（也记录其他人的 drinking，其他人恒为 0） */
  drinkStreak: number;
  drankToday: boolean;
  face: number; // 刘易斯的面子，0-100（其他人也有，但只有刘易斯会被规则用到）
  desire: number; // 想见某人的强度（刘易斯/玛妮的私下会面）
  selfImage: string; // 自我认知（会演变）
  intent: { day: number; id: string; reason: string } | null;
  cooldowns: Record<string, number>; // key -> tick 之前不能再做
  shiftsCutUntilDay: number; // 玛妮减班截止的天数（<=当天则恢复）
  /** 谢恩当天是否误工（宿醉没上工 / 躲着玛妮没去牧场） */
  missedShiftToday: boolean;
  /** 谢恩当天实际上了工 */
  workedToday: boolean;
  /** 谢恩带着宿醉上工，牧场照料会受影响 */
  hungoverWorkToday: boolean;
  /** 当天牧场因谢恩饮酒/误工而照看不周 */
  ranchNeglectedToday: boolean;
}

export interface RelState {
  trust: number;
  grievance: number;
  type: string;
  background: string;
  baseAffection: number;
  baseTrust: number;
}

export type CommitmentKind = "no_drink" | "tab" | "keep_secret" | "wage_due";
export interface Commitment {
  id: string;
  kind: CommitmentKind;
  from: NpcId; // 承诺人/欠方
  to: NpcId; // 被承诺人/被欠方
  createdTick: number;
  dueTick: number;
  status: "open" | "kept" | "broken" | "paid" | "defaulted" | "void";
  detail: Record<string, string | number>;
  witnesses: NpcId[];
}

export interface Secret {
  id: string;
  topic: "lewis_marnie";
  about: [NpcId, NpcId];
  /** 引擎内部对照：仅当某人自己判断出「有隐瞒」或听到明确猜测时写入。不得作为 prompt 的真相来源。 */
  knowers: NpcId[];
}

export type ObservationCue =
  | "lowered_voices"
  | "parted_quickly"
  | "sat_aside"
  | "looked_uneasy"
  | "checked_around"
  | "unusual_pair"
  | "private_location"
  | "public_place_odd"
  | "goods_pushed_back"
  | "awkward_pause"
  | "asked_not_to_tell"
  | "ordinary_together";

export interface Observation {
  id: string;
  tick: number;
  day: number;
  period: Period;
  scene: SceneId;
  observer: NpcId;
  actors: NpcId[];
  cues: ObservationCue[];
  text: string;
  /** 引擎内部分类，不作为对观察者的情节结论 */
  sourceKind: string;
}

export type BeliefKind = "ordinary" | "seems_off" | "guessed_hidden";
export type BeliefSource = "judgment" | "told" | "self";
export interface Belief {
  id: string;
  npc: NpcId;
  about: NpcId[];
  topic: string;
  kind: BeliefKind;
  confidence: number;
  source: BeliefSource;
  tick: number;
  text: string;
  fromObservation?: string;
}

export interface SensitiveMatter {
  id: string;
  owners: NpcId[];
  topic: string;
  about: NpcId[];
  createdTick: number;
  scene: SceneId;
  /** 当事人认为可能注意到的人（当时在场），不是「已经知道秘密」 */
  possiblyNoticed: NpcId[];
}

export type RumorKind = "shane_broke_promise" | "lewis_marnie_meeting" | "shane_unpaid_tab" | "leah_snubbed" | "pierre_refused_goods";
export interface RumorHolder {
  cred: number; // 可信度 0-1，每传一次下降
  from: NpcId | null; // 听谁说的（null=亲眼所见）
  tick: number;
}
export interface Rumor {
  id: string;
  kind: RumorKind;
  subject: NpcId; // 流言说的是谁
  others: NpcId[]; // 牵涉的其他人
  text: string;
  originTick: number;
  strength: number; // 随天数衰减
  eager: boolean; // 目击者想传
  holders: Partial<Record<NpcId, RumorHolder>>;
  /** 传出时带着传者自己的理解层级，不是引擎结论 */
  claim?: BeliefKind;
}

export interface Memory {
  id: string;
  tick: number;
  day: number;
  period: Period;
  participants: NpcId[];
  kind: string;
  text: string;
  valence: number; // -1..1
  weight: number; // 随时间淡化
}

export type InviteActivity = "exhibit" | "lesson" | "drink" | "meet";
export interface Invitation {
  id: string;
  from: NpcId;
  to: NpcId;
  activity: InviteActivity;
  scene: SceneId;
  dueTick: number;
  status: "accepted" | "declined" | "done" | "missed";
  secret: boolean;
}

export interface SocialEvent {
  id: string;
  day: number;
  period: Period;
  tick: number;
  kind: string;
  actors: NpcId[];
  text: string;
  p?: number;
  roll?: number;
  outcome?: string;
  line?: string; // 台词（RuleMind 模板或 CursorSdkMind 润色）
}

export interface SocialState {
  version: 1;
  rng: number;
  idSeq: number;
  npcs: Record<NpcId, NpcInner>;
  rel: Record<string, RelState>; // `${from}>${to}`
  commitments: Commitment[];
  secrets: Secret[];
  rumors: Rumor[];
  invitations: Invitation[];
  memories: Memory[];
  events: SocialEvent[];
  observations: Observation[];
  beliefs: Belief[];
  sensitive: SensitiveMatter[];
  /** 最近一次私下会面地点，用于避免总躲在同一处 */
  lastMeetingScenes: SceneId[];
  /** 玛妮卖蛋/莉亚卖木雕被拒的计数，决定降价 */
  sellRefusals: Record<string, number>;
  leahPrice: number;
  /** 每日意图记录（不进事件表，避免污染降权统计） */
  intentLog: { day: number; npc: NpcId; id: string; reason: string; source: string; weights?: Record<string, number>; probabilities?: Record<string, number> }[];
}

export interface MindView {
  npc: NpcId;
  day: number;
  period: Period;
  scene: SceneId;
  /** 事实：来自引擎，权威 */
  facts: {
    gold: number;
    holding: Record<string, number>;
    present: NpcId[];
    openCommitments: { id: string; kind: string; from: NpcId; to: NpcId; dueDay: number; detail: Record<string, string | number> }[];
    myIntentToday: string | null;
  };
  self: { name: string; role: string; mood: number; stress: number; traits: Traits; selfImage: string; goals: string[] };
  relationships: {
    other: NpcId;
    type: string;
    background: string;
    affection: number;
    trust: number;
    grievance: number;
    /** 我自己觉得对方可能注意到了我不愿公开的事（来自我的敏感事项/看法，不是全局 knowers） */
    mayHaveNoticedMe: boolean;
    /** 我自己形成的看法：猜对方在隐瞒什么（不是引擎授予的「已知道秘密」） */
    iSuspectTheyHide: boolean;
    sharedMemories: string[];
  }[];
  rumorsIHeard: { kind: string; about: NpcId; text: string; credibility: number; heardFrom: NpcId | null }[];
  /** 这个人自己收到的观察（可观察事实，不是情节结论） */
  observationsRecent: { text: string; actors: NpcId[]; cues: ObservationCue[]; scene: SceneId }[];
  /** 这个人自己形成的看法 */
  beliefs: { about: NpcId[]; kind: BeliefKind; text: string; confidence: number; source: string }[];
  todaysEvents: string[];
  /** 记忆文档摘要：可能过时，以 facts 为准 */
  memoryNote: { text: string; mayBeStale: true };
}

export interface DecideOption {
  id: string;
  label: string;
  consequence?: string;
  weight: number;
}
export type DecideTrigger = "daily_intent" | "witness_judge" | "witness_react" | "witness" | "betrayed" | "invite" | "persuade" | "refuse_sale" | "request_secrecy" | "promise_secrecy" | "ask_tab" | "ask_treat" | "propose_meeting" | "apology" | "treat" | "repay_tab" | "keep_promise" | "deny" | "come_clean" | "ask_help" | "cover" | "reconcile";
export interface DecideRequest {
  trigger: DecideTrigger;
  npc: NpcId;
  question: string;
  view: MindView;
  options: DecideOption[];
  /** 引擎预先抽好的 [0,1) 随机数；RuleMind 用它做加权抽样，保证可复现 */
  roll: number;
}
export interface DecideResponse {
  choice: string;
  reason: string;
  say?: string;
  source: "rule" | "cursor" | "jev" | "fallback";
  note?: string;
  /** 用于采样的分布（Jev 或规则权重归一化后） */
  probabilities?: Record<string, number>;
}
export interface ReflectRequest {
  npc: NpcId;
  day: number;
  view: MindView;
  dayEvents: string[];
}
export interface ReflectResponse {
  notes: string;
  selfImage?: string;
  source: "rule" | "cursor" | "fallback";
}
export interface SpeakRequest {
  npc: NpcId;
  view: MindView;
  event: { kind: string; text: string; others: NpcId[] };
  roll: number;
}

export interface NpcMind {
  readonly name: string;
  decide(req: DecideRequest): Promise<DecideResponse>;
  reflect(req: ReflectRequest): Promise<ReflectResponse>;
  speak(req: SpeakRequest): Promise<string>;
  /** 该 NPC 是否由真实智能体驱动（用于部分 NPC 上 LLM 的演示） */
  drives?(npc: NpcId): boolean;
  close?(): Promise<void>;
  stats?(): unknown;
}

export interface MemoryEntry {
  tick: number;
  day: number;
  period: Period;
  kind: string;
  text: string;
  others: NpcId[];
}
export interface MemoryStore {
  readonly kind: string;
  init(npc: NpcId, seed: { profile: string; relationships: string }): Promise<void>;
  /** 记忆摘要（可能过时） */
  summary(npc: NpcId): Promise<string>;
  /** 按关系检索与某人相关的记忆 */
  retrieveByRelation(npc: NpcId, other: NpcId, limit: number): Promise<string[]>;
  append(npc: NpcId, entry: MemoryEntry): Promise<void>;
  /** 夜间整理：写入一天的回顾，并可更新自我认知 */
  consolidate(npc: NpcId, day: number, digest: string, selfImage?: string): Promise<void>;
  /** 引擎每夜把当前关系数值刷新进“关系”记忆（文档实现写 relationships.md） */
  syncRelationships?(npc: NpcId, text: string): Promise<void>;
  /** 文档/图谱所在位置（供智能体的 cwd 使用）；非文件实现返回 undefined */
  workdir(npc: NpcId): string | undefined;
  /** 文档内容指纹，用来确认智能体真的更新了记忆 */
  fingerprint?(npc: NpcId): string;
}
