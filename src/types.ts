/** Core types for the 鹈鹕镇 ledger. */

export const SCENES = ["farm", "store", "ranch", "saloon", "forge", "square"] as const;
export type SceneId = (typeof SCENES)[number];

export const PERIODS = ["morning", "afternoon", "evening", "night"] as const;
export type Period = (typeof PERIODS)[number];

export const ACTORS = [
  "farmer",
  "pierre",
  "marnie",
  "shane",
  "gus",
  "clint",
  "leah",
  "penny",
  "lewis",
] as const;
export type ActorId = (typeof ACTORS)[number];

export const NPCS = ACTORS.filter((a) => a !== "farmer") as Exclude<ActorId, "farmer">[];

export type ItemType =
  | "gold"
  | "stamina"
  | "parsnip_seed"
  | "parsnip"
  | "parsnip_poor"
  | "hoe"
  | "hoe_copper"
  | "watering_can"
  | "watering_can_copper"
  | "empty_plot"
  | "growing_plot"
  | "hay"
  | "chicken"
  | "egg"
  | "beer"
  | "soup"
  | "meal"
  | "bread"
  | "wood"
  | "wood_carving"
  | "salad"
  | "copper_ore";

export const STACKABLE: ReadonlySet<ItemType> = new Set([
  "gold",
  "stamina",
  "parsnip_seed",
  "parsnip",
  "parsnip_poor",
  "hay",
  "egg",
  "beer",
  "soup",
  "meal",
  "bread",
  "wood",
  "wood_carving",
  "salad",
  "copper_ore",
]);

export const PERISHABLE: ReadonlySet<ItemType> = new Set([
  "parsnip",
  "parsnip_poor",
  "egg",
  "beer",
  "soup",
  "meal",
  "bread",
  "salad",
]);

export const UNIQUE_TYPES: ReadonlySet<ItemType> = new Set([
  "hoe",
  "hoe_copper",
  "watering_can",
  "watering_can_copper",
  "empty_plot",
  "growing_plot",
  "chicken",
]);

export interface Item {
  id: string;
  type: ItemType;
  owner: ActorId;
  qty: number;
  attrs: ItemAttrs;
}

export interface ItemAttrs {
  crop?: "parsnip";
  plantedTick?: number;
  dueTick?: number;
  tendedDays?: number[];
  ready?: boolean;
  createdTick?: number;
  lastFedDay?: number;
}

export interface Actor {
  id: ActorId;
  scene: SceneId;
  busy: BusyJob | null;
}

export interface BusyJob {
  rule: "ranch_shift" | "upgrade" | "tutor" | "rest";
  payload: Record<string, unknown>;
}

export interface Offer {
  id: string;
  from: ActorId;
  to: ActorId | "*";
  giveType: ItemType;
  giveQty: number;
  askType: ItemType;
  askQty: number;
}

export interface Flags {
  cropSold: boolean;
  fridaySaloon: boolean;
}

export interface WorldState {
  seq: number;
  idSeq: number;
  tick: number;
  day: number;
  period: Period;
  year: 1;
  season: "spring";
  weekEnded: boolean;
  actors: Record<ActorId, Actor>;
  items: Record<string, Item>;
  offers: Record<string, Offer>;
  authorizations: { actor: ActorId; permit: "ranch_shift" }[];
  flags: Flags;
  goldAtGenesis: number;
}

export type RuleId =
  | "go"
  | "rest"
  | "gift"
  | "offer"
  | "accept"
  | "revoke"
  | "plant"
  | "tend"
  | "harvest"
  | "buy"
  | "sell"
  | "ranch_shift"
  | "upgrade"
  | "carve"
  | "tutor"
  | "stay";

export interface LegalAction {
  id: string;
  rule: RuleId | "wait" | "status" | "talk";
  label: string;
  args?: Record<string, string | number>;
  kind: "move" | "wait" | "status" | "talk" | "work" | "trade" | "social" | "craft";
}

export type Delta =
  | { op: "set_scene"; actor: ActorId; from: SceneId; to: SceneId }
  | { op: "item_qty"; itemId: string; from: number; to: number }
  | { op: "item_create"; item: Item }
  | { op: "item_update"; itemId: string; attrs: ItemAttrs; type?: ItemType }
  | { op: "item_remove"; itemId: string }
  | { op: "offer_create"; offer: Offer }
  | { op: "offer_remove"; offerId: string }
  | { op: "flag"; key: keyof Flags; value: boolean }
  | { op: "busy_set"; actor: ActorId; busy: BusyJob | null }
  | { op: "time"; day: number; period: Period; tick: number }
  | { op: "week_end" }
  | { op: "id_seq"; to: number };

export type LedgerEvent =
  | { type: "genesis"; seq: 0; state: WorldState }
  | {
      type: "txn";
      seq: number;
      actor: ActorId;
      rule: RuleId;
      actionId: string;
      args: Record<string, string | number>;
      deltas: Delta[];
      narration: string;
    }
  | {
      type: "settle";
      seq: number;
      kind: "duration" | "night" | "time";
      deltas: Delta[];
      narration: string;
    };

export interface RelationshipMap {
  /** key is `${a}|${b}` with a < b alphabetically for undirected storage; we also store directed as `${from}>${to}` */
  [pair: string]: number;
}

export interface ChronicleLine {
  day: number;
  period: Period;
  tick: number;
  text: string;
  source: "txn" | "settle" | "talk" | "system";
  actor?: ActorId;
  committed?: boolean;
}

export interface SideState {
  relationships: RelationshipMap;
  chronicle: ChronicleLine[];
  rng: number;
  talksThisPeriod: string[];
  gusTreatedWeek: boolean;
  leahOfferedIds: string[];
  introShown: boolean;
}

export interface GoalProgress {
  cropSold: boolean;
  goldReached: boolean;
  fridaySaloon: boolean;
  gold: number;
  complete: boolean;
  weekEnded: boolean;
  text: string;
}

export interface PublicStatus {
  day: number;
  weekday: string;
  period: Period;
  periodName: string;
  season: "spring";
  year: 1;
  tick: number;
  scene: SceneId;
  sceneName: string;
  stamina: { current: number; cap: number };
  gold: number;
  inventory: { type: ItemType; name: string; qty: number; id: string }[];
  plots: {
    id: string;
    label: string;
    status: string;
    tendedToday: boolean;
    ready: boolean;
  }[];
  present: { id: ActorId; name: string }[];
  relationships: { id: ActorId; name: string; score: number; note: string }[];
  goal: GoalProgress;
  weekEnded: boolean;
}

export interface CommandResult {
  ok: boolean;
  status: PublicStatus;
  narration: string;
  actions: LegalAction[];
  events: { summary: string; committed: boolean }[];
  error?: string;
}
