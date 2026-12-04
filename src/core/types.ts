/** 内容契约（来自 YAML/JSON 内容包）与运行时状态类型。核心代码不认识任何具体角色、地点或剧情。 */

export type Id = string;

/** 条件：单键对象 `{ 算子: 参数 }`；数组等价于 `{ all: [...] }`。算子由注册表提供，可被插件扩展。 */
export type Condition = { [op: string]: unknown } | Condition[];

/** 效果：单键对象 `{ 算子: 参数 }`。算子由注册表提供，可被插件扩展。 */
export type Effect = { [op: string]: unknown };

/** 数值比较：任意组合 gte/lte/gt/lt/eq。 */
export interface NumCmp {
  gte?: number;
  lte?: number;
  gt?: number;
  lt?: number;
  eq?: number;
}

// ---------------------------------------------------------------- 配置

export interface SlotDef {
  id: Id;
  name: string;
  /** 这个时段是否进行社交结算（夜里通常只在同住的人之间发生）。 */
  social?: boolean;
}

export interface CalendarConfig {
  seasons: { id: Id; name: string }[];
  daysPerSeason: number;
  weekdays: string[];
  slots: SlotDef[];
}

export interface RelDimDef {
  id: Id;
  name: string;
  min: number;
  max: number;
  default: number;
  /** 每天向初始值回归的比例（0..1）。 */
  decay: number;
  /** 每条边每天最多变化多少（绝对值）。 */
  dailyCap: number;
}

export interface Guardrail {
  id: Id;
  /** 剧情弧带有该标签时生效。 */
  arcTag: string;
  /** 每个参与者都要满足（绑定 $self）。 */
  eachParticipant?: Condition;
  /** 每对参与者都要满足（绑定 $x、$y）。 */
  eachPair?: Condition;
}

export interface SimConfig {
  calendar: CalendarConfig;
  relationship: {
    dims: RelDimDef[];
    /** 带某标签的关系，某些维度不低于下限，例如家人好感不会跌穿。 */
    floors: Record<string, Record<string, number>>;
  };
  mood: { min: number; max: number; decay: number };
  memory: {
    strategy: Id;
    capacity: number;
    retrieveK: number;
    reflectThreshold: number;
    recencyHalfLifeDays: number;
  };
  social: {
    initiativeTrait: string;
    interactionsPerGroup: number;
    idleWeight: number;
    repeatPenalty: number;
    witnessMemoryImportance: number;
    incidentMinImportance: number;
    wanderSlots: Id[];
  };
  director: {
    maxActiveArcs: number;
    maxStoryletsPerDay: number;
    newArcChancePerDay: number;
    beatTimeoutDays: number;
    weeklyTensionTarget: number;
    defaultBeatSlots: Id[];
  };
  emergent: {
    threshold: number;
    windowDays: number;
    maxPerSeason: number;
    pairCooldownDays: number;
  };
  llm: {
    providers: Id[];
    dailyBudget: number;
    timeoutMs: number;
    maxLinesPerBeat: number;
  };
  chronicle: { minImportance: number };
  guardrails: Guardrail[];
  reflection: {
    positive: string[];
    negative: string[];
  };
  /** 插件自定义配置放这里，核心不解释。 */
  plugins: Record<string, unknown>;
}

// ---------------------------------------------------------------- 内容定义

export interface LocationDef {
  id: Id;
  name: string;
  tags: string[];
  description?: string;
}

export interface GoalDef {
  id: Id;
  name: string;
  tags: string[];
}

export interface ScheduleDef {
  default: Record<Id, Id>;
  variants?: { when: Condition; slots: Record<Id, Id> }[];
  /** 空闲时段随机去公共场所闲逛的概率。 */
  wander?: number;
}

export interface EdgeInit {
  labels?: string[];
  note?: string;
  [dim: string]: number | string | string[] | undefined;
}

export interface CharacterDef {
  id: Id;
  name: string;
  role?: string;
  bio?: string;
  tags: string[];
  traits: Record<string, number>;
  mood?: number;
  home: Id;
  goals: GoalDef[];
  voice: { tone?: string; catchphrases: string[]; samples: string[] };
  schedule: ScheduleDef;
  relationships: Record<Id, EdgeInit>;
  memoryStrategy?: Id;
}

export interface RelationshipPatch {
  from: Id;
  to: Id;
  labels?: string[];
  note?: string;
  [dim: string]: number | string | string[] | undefined;
}

export interface FactDef {
  id: Id;
  text: string;
  about: Id[];
  knownBy: Id[];
  secret?: boolean;
  /** 听到这件事时对当事人的观感偏向（-1..1）。 */
  valence?: number;
  tags?: string[];
}

export interface UtilityTerm {
  /** 行动者对目标某个关系维度。 */
  rel?: Id;
  /** 目标对行动者某个关系维度。 */
  relBack?: Id;
  trait?: string;
  mood?: boolean;
  who?: string;
  /** rel/relBack 的另一方，默认 `$target`。 */
  to?: string;
  center?: number;
  w?: number;
  when?: Condition;
  add?: number;
  mul?: number;
  /** 行动者有带此标签的目标时加分。 */
  goal?: string;
}

export interface Utility {
  base: number;
  terms?: UtilityTerm[];
}

export interface OutcomeDef {
  id: Id;
  weight?: Utility | number;
  effects?: Effect[];
  text: string[];
  importance?: number;
  valence?: number;
  tags?: string[];
}

export interface ActionDef {
  id: Id;
  name: string;
  tags: string[];
  requires?: Condition;
  utility: Utility;
  outcomes: OutcomeDef[];
  cooldownSlots?: number;
  /** 插件可以挂额外字段，核心不解释。 */
  [extra: string]: unknown;
}

export interface ChoiceDef {
  id: Id;
  label: string;
  utility: Utility;
  effects?: Effect[];
  text?: string[];
}

export interface BeatDef {
  id: Id;
  title: string;
  mustHappen: string;
  participants: string[];
  /** `$角色` 当前所在地；`home:$角色` 住处；或地点 id。 */
  location: string;
  slots?: Id[];
  /** 条件不满足就等待（超时则整条弧不了了之）。 */
  when?: Condition;
  /** 轮到这一拍时条件不满足就跳过它，用来做分支。 */
  skipUnless?: Condition;
  gapDays?: [number, number];
  choice?: { chooser: string; options: ChoiceDef[] };
  effects?: Effect[];
  text: string[];
  importance?: number;
  tension?: number;
}

export interface EndingDef {
  id: Id;
  title: string;
  when?: Condition;
  effects?: Effect[];
  text: string[];
}

export interface RoleDef {
  fixed?: Id;
  cast?: Condition;
}

export interface ArcDef {
  id: Id;
  title: string;
  kind: "arc" | "storylet";
  tags: string[];
  priority?: number;
  cooldownDays?: number;
  once?: boolean;
  roles: Record<string, RoleDef>;
  trigger?: Condition;
  vars?: Record<string, number>;
  beats: BeatDef[];
  endings: EndingDef[];
  /** 由涌现晋升生成的弧会带上来源事件。 */
  origin?: { incident: string; pattern: Id; pair?: string; day?: number };
}

export interface EmergentPatternDef {
  id: Id;
  matchTags: string[];
  /** 剧情弧模板，角色 a、b 在晋升时绑定到事件双方。 */
  arc: Omit<ArcDef, "id" | "roles"> & { roles?: Record<string, RoleDef> };
}

export interface FestivalDef {
  id: Id;
  name: string;
  season: Id;
  day: number;
  slot: Id;
  location: Id;
  text?: string;
}

// ---------------------------------------------------------------- 运行时状态（全部可 JSON 序列化）

export interface Memory {
  id: string;
  day: number;
  slot: number;
  text: string;
  importance: number;
  valence: number;
  people: Id[];
  tags: string[];
  location: Id;
  source: "self" | "witnessed" | "heard" | "reflection";
}

export interface Belief {
  id: string;
  day: number;
  about: Id;
  text: string;
  valence: number;
}

export interface CharacterState {
  id: Id;
  location: Id;
  mood: number;
  baseMood: number;
  traits: Record<string, number>;
  tags: string[];
  knows: Id[];
  memories: Memory[];
  beliefs: Belief[];
  exposure: number;
  importanceSinceReflect: number;
  /** 本时段被导演占用（参与节拍），社交系统跳过。 */
  claimedSlot: number;
}

export interface RelEdge {
  dims: Record<string, number>;
  baseline: Record<string, number>;
  labels: string[];
  note?: string;
  today: Record<string, number>;
}

export interface ArcInstance {
  uid: string;
  defId: Id;
  bindings: Record<string, Id>;
  beatIndex: number;
  vars: Record<string, number>;
  startedDay: number;
  lastProgressDay: number;
  nextEarliestDay: number;
  choices: { beat: Id; choice: Id; by: Id }[];
}

export interface ArcRecord {
  uid: string;
  defId: Id;
  title: string;
  bindings: Record<string, Id>;
  startedDay: number;
  endedDay: number;
  ending: Id;
  endingTitle: string;
  choices: { beat: Id; choice: Id; by: Id }[];
  emergent: boolean;
}

export interface Incident {
  id: string;
  day: number;
  slot: number;
  actor: Id;
  target: Id;
  action: Id;
  outcome: Id;
  importance: number;
  valence: number;
  tags: string[];
  text: string;
}

export type ChronicleKind = "day" | "social" | "beat" | "line" | "arc" | "reflection" | "festival" | "emergent" | "system";

export interface ChronicleEntry {
  day: number;
  slot: number;
  kind: ChronicleKind;
  text: string;
  importance: number;
  people: Id[];
  arc?: string;
  speaker?: Id;
}

export interface Clock {
  /** 从 1 开始的绝对天数。 */
  day: number;
  slot: number;
}

export interface WorldState {
  version: 2;
  seed: number;
  rng: number;
  clock: Clock;
  chars: Record<Id, CharacterState>;
  rel: Record<string, RelEdge>;
  flags: Record<string, number | string | boolean>;
  arcs: {
    active: ArcInstance[];
    done: ArcRecord[];
    lastStarted: Record<Id, number>;
    timesUsed: Record<Id, number>;
    emergentLibrary: ArcDef[];
    promotedThisSeason: number;
    pairCooldown: Record<string, number>;
  };
  incidents: Incident[];
  recentActions: Record<string, number>;
  tensionLog: { day: number; tension: number }[];
  chronicle: ChronicleEntry[];
  seq: number;
}
