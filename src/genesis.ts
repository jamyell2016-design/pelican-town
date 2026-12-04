import { STAMINA_CAP, tickOf } from "./catalog.ts";
import type { Actor, ActorId, Item, ItemType, SceneId, SideState, WorldState } from "./types.ts";
import { ACTORS, STACKABLE } from "./types.ts";
import { totalOf } from "./util.ts";

function actor(id: ActorId, scene: SceneId): Actor {
  return { id, scene, busy: null };
}

function stack(id: string, type: ItemType, owner: ActorId, qty: number, createdTick = 0): Item {
  const attrs = STACKABLE.has(type) && type !== "gold" && type !== "stamina" && type !== "parsnip_seed" && type !== "hay" && type !== "wood" && type !== "copper_ore"
    ? { createdTick }
    : {};
  return { id, type, owner, qty, attrs };
}

function unique(id: string, type: ItemType, owner: ActorId): Item {
  return { id, type, owner, qty: 1, attrs: {} };
}

export function createGenesis(): WorldState {
  const items: Record<string, Item> = {};
  const add = (it: Item) => {
    items[it.id] = it;
  };

  // Farmer
  add(stack("farmer_gold", "gold", "farmer", 500));
  add(stack("farmer_stamina", "stamina", "farmer", STAMINA_CAP));
  add(unique("farmer_hoe", "hoe", "farmer"));
  add(unique("farmer_can", "watering_can", "farmer"));
  for (let i = 1; i <= 6; i++) add(unique(`plot_${i}`, "empty_plot", "farmer"));
  add(stack("farmer_parsnip_seed", "parsnip_seed", "farmer", 15));

  // Pierre: comfortable gold, shop stock
  add(stack("pierre_gold", "gold", "pierre", 2000));
  add(stack("pierre_stamina", "stamina", "pierre", STAMINA_CAP));
  add(stack("pierre_parsnip_seed", "parsnip_seed", "pierre", 40));
  add(stack("pierre_bread", "bread", "pierre", 12, 0));
  add(stack("pierre_ore", "copper_ore", "pierre", 6));

  // Marnie: tight-ish gold, hay, 3 chickens, some food
  add(stack("marnie_gold", "gold", "marnie", 700));
  add(stack("marnie_stamina", "stamina", "marnie", STAMINA_CAP));
  add(stack("marnie_hay", "hay", "marnie", 24));
  add(unique("chicken_1", "chicken", "marnie"));
  add(unique("chicken_2", "chicken", "marnie"));
  add(unique("chicken_3", "chicken", "marnie"));
  add(stack("marnie_bread", "bread", "marnie", 4, 0));
  add(stack("marnie_egg", "egg", "marnie", 2, 0));

  // Shane: almost broke, almost no inventory
  add(stack("shane_gold", "gold", "shane", 20));
  add(stack("shane_stamina", "stamina", "shane", STAMINA_CAP));

  // Gus
  add(stack("gus_gold", "gold", "gus", 900));
  add(stack("gus_stamina", "stamina", "gus", STAMINA_CAP));
  add(stack("gus_beer", "beer", "gus", 24, 0));
  add(stack("gus_soup", "soup", "gus", 12, 0));
  add(stack("gus_meal", "meal", "gus", 8, 0));

  // Clint
  add(stack("clint_gold", "gold", "clint", 500));
  add(stack("clint_stamina", "stamina", "clint", STAMINA_CAP));
  add(stack("clint_ore", "copper_ore", "clint", 4));

  // Leah
  add(stack("leah_gold", "gold", "leah", 180));
  add(stack("leah_stamina", "stamina", "leah", STAMINA_CAP));
  add(stack("leah_wood", "wood", "leah", 8));
  add(stack("leah_salad", "salad", "leah", 3, 0));

  // Penny
  add(stack("penny_gold", "gold", "penny", 25));
  add(stack("penny_stamina", "stamina", "penny", STAMINA_CAP));

  // Lewis: some gold, NO mint rights (there is no mint-gold rule)
  add(stack("lewis_gold", "gold", "lewis", 350));
  add(stack("lewis_stamina", "stamina", "lewis", STAMINA_CAP));
  add(stack("lewis_bread", "bread", "lewis", 2, 0));

  const actors = {
    farmer: actor("farmer", "farm"),
    pierre: actor("pierre", "store"),
    marnie: actor("marnie", "ranch"),
    shane: actor("shane", "ranch"),
    gus: actor("gus", "saloon"),
    clint: actor("clint", "forge"),
    leah: actor("leah", "square"),
    penny: actor("penny", "square"),
    lewis: actor("lewis", "square"),
  } as WorldState["actors"];

  const state: WorldState = {
    seq: 0,
    idSeq: 100,
    tick: tickOf(1, "morning"),
    day: 1,
    period: "morning",
    year: 1,
    season: "spring",
    weekEnded: false,
    actors,
    items,
    offers: {},
    authorizations: [{ actor: "shane", permit: "ranch_shift" }],
    flags: { cropSold: false, fridaySaloon: false },
    goldAtGenesis: 0,
  };
  state.goldAtGenesis = totalOf(state, "gold");

  // sanity: every actor exists
  for (const id of ACTORS) {
    if (!state.actors[id]) throw new Error(`missing actor ${id}`);
    if (qtyOfSafe(state, id, "gold") === undefined) throw new Error(`missing gold for ${id}`);
  }

  return state;
}

function qtyOfSafe(state: WorldState, owner: ActorId, type: ItemType): number {
  let n = 0;
  let found = false;
  for (const it of Object.values(state.items)) {
    if (it.owner === owner && it.type === type) {
      n += it.qty;
      found = true;
    }
  }
  return found ? n : (undefined as unknown as number);
}

export function initialSide(seed = 0x51e1ca70): SideState {
  return {
    relationships: {
      // directed scores 0–100; 0 = stranger, 40 = acquaintance
      "farmer>pierre": 0,
      "farmer>marnie": 0,
      "farmer>shane": 0,
      "farmer>gus": 0,
      "farmer>clint": 0,
      "farmer>leah": 0,
      "farmer>penny": 0,
      "farmer>lewis": 0,
      "pierre>farmer": 10,
      "marnie>farmer": 15,
      "shane>farmer": 5,
      "gus>farmer": 15,
      "clint>farmer": 5,
      "leah>farmer": 15,
      "penny>farmer": 15,
      "lewis>farmer": 20,
      "marnie>shane": 80,
      "shane>marnie": 75,
      "marnie>lewis": 60,
      "lewis>marnie": 62,
      "gus>shane": 45,
      "shane>gus": 40,
      "leah>gus": 35,
      "penny>leah": 40,
      "leah>penny": 40,
      "lewis>pierre": 35,
      "pierre>lewis": 30,
      "marnie>pierre": 30,
      "pierre>marnie": 28,
    },
    chronicle: [],
    rng: seed >>> 0,
    talksThisPeriod: [],
    gusTreatedWeek: false,
    leahOfferedIds: [],
    introShown: false,
  };
}

/** Documented faucet: night rest (and the daytime `rest` rule) mint stamina up to STAMINA_CAP.
 * No other rule may mint gold or stamina. Gold has no faucet; Lewis has no mint rights. */
export const STAMINA_FAUCET_NOTE =
  "体力水龙头：只有 rest 规则与夜间结算可将体力铸到上限（100）。体力不是从他人库存转移的。金币没有水龙头，全图金币总量守恒。";
