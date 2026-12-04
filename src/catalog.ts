import type { ActorId, ItemType, Period, SceneId } from "./types.ts";

export const STAMINA_CAP = 100;
export const PLANT_STAMINA = 2;
export const TEND_STAMINA = 2;
export const SHIFT_STAMINA = 25;
export const SHIFT_WAGE = 80;
export const CARVE_STAMINA = 10;
export const TUTOR_STAMINA = 20;
export const TUTOR_FEE = 50;
export const CROP_PERIODS = 16; // 4 days: plant Mon morning, ready Fri morning
export const SPOIL_PERIODS = 32; // 8 days, so starting food lasts through week 1
export const UPGRADE_GOLD = 200;
export const REL_CAP = 100;

export const WEEKDAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"] as const;

export const SCENE_NAME: Record<SceneId, string> = {
  farm: "农场",
  store: "杂货店",
  ranch: "牧场",
  saloon: "酒馆",
  forge: "铁匠铺",
  square: "广场",
};

export const PERIOD_NAME: Record<Period, string> = {
  morning: "上午",
  afternoon: "下午",
  evening: "傍晚",
  night: "夜里",
};

export const ACTOR_NAME: Record<ActorId, string> = {
  farmer: "农夫",
  pierre: "皮埃尔",
  marnie: "玛妮",
  shane: "谢恩",
  gus: "格斯",
  clint: "克林特",
  leah: "莉亚",
  penny: "佩妮",
  lewis: "刘易斯",
};

export const ITEM_NAME: Record<ItemType, string> = {
  gold: "金",
  stamina: "体力",
  parsnip_seed: "防风草种子",
  parsnip: "防风草",
  parsnip_poor: "劣质防风草",
  hoe: "锄头",
  hoe_copper: "铜锄",
  watering_can: "喷壶",
  watering_can_copper: "铜喷壶",
  empty_plot: "空地",
  growing_plot: "作物",
  hay: "干草",
  chicken: "鸡",
  egg: "鸡蛋",
  beer: "啤酒",
  soup: "蔬菜汤",
  meal: "简餐",
  bread: "面包",
  wood: "木头",
  wood_carving: "木雕",
  salad: "野菜沙拉",
  copper_ore: "铜矿石",
};

export interface ShopDef {
  id: "pierre" | "marnie" | "gus";
  owner: ActorId;
  scene: SceneId;
  periods: Period[];
  sellToPlayer: Partial<Record<ItemType, number>>;
  buyFromPlayer: Partial<Record<ItemType, number>>;
}

export const SHOPS: Record<"pierre" | "marnie" | "gus", ShopDef> = {
  pierre: {
    id: "pierre",
    owner: "pierre",
    scene: "store",
    periods: ["morning", "afternoon"],
    sellToPlayer: { parsnip_seed: 20, bread: 60, copper_ore: 75 },
    buyFromPlayer: {
      parsnip: 35,
      parsnip_poor: 15,
      egg: 40,
      wood: 8,
      wood_carving: 100,
      salad: 30,
    },
  },
  marnie: {
    id: "marnie",
    owner: "marnie",
    scene: "ranch",
    periods: ["morning", "afternoon"],
    sellToPlayer: { hay: 50, chicken: 800, egg: 60 },
    buyFromPlayer: { hay: 30, egg: 50 },
  },
  gus: {
    id: "gus",
    owner: "gus",
    scene: "saloon",
    periods: ["evening"],
    sellToPlayer: { beer: 40, soup: 50, meal: 80 },
    buyFromPlayer: {},
  },
};

export const TOOL_UPGRADES: Record<string, { from: ItemType; to: ItemType; ore: number; gold: number }> = {
  hoe: { from: "hoe", to: "hoe_copper", ore: 1, gold: UPGRADE_GOLD },
  watering_can: { from: "watering_can", to: "watering_can_copper", ore: 1, gold: UPGRADE_GOLD },
};

export function periodIndex(p: Period): number {
  return { morning: 0, afternoon: 1, evening: 2, night: 3 }[p];
}

export function tickOf(day: number, period: Period): number {
  return (day - 1) * 4 + periodIndex(period);
}

export function weekdayOf(day: number): string {
  return WEEKDAYS[(day - 1) % 7] ?? `第${day}日`;
}

export function nextPeriod(day: number, period: Period): { day: number; period: Period; tick: number; nightSettle: boolean; weekEnd: boolean } {
  if (period === "morning") return { day, period: "afternoon", tick: tickOf(day, "afternoon"), nightSettle: false, weekEnd: false };
  if (period === "afternoon") return { day, period: "evening", tick: tickOf(day, "evening"), nightSettle: false, weekEnd: false };
  if (period === "evening") {
    return { day, period: "night", tick: tickOf(day, "night"), nightSettle: true, weekEnd: day >= 7 };
  }
  // night → next morning (should be used only if week not ended)
  const d = day + 1;
  return { day: d, period: "morning", tick: tickOf(d, "morning"), nightSettle: false, weekEnd: false };
}

export const SCENE_DESC: Record<SceneId, Record<Period, string> | string> = {
  farm: {
    morning: "你站在农场上。春日的露水还挂在篱笆上，六块地静静地等着。远处能听见镇上隐约的声响。",
    afternoon: "午后的农场有些晒。泥土的气息混着青草味，适合再照看一遍田里的作物。",
    evening: "暮色漫上田垄。天边有一层淡粉色，远处酒馆已经隐约亮起灯来。",
    night: "夜里的农场只剩虫鸣。该休息了。",
  },
  store: {
    morning: "皮埃尔的杂货店刚开门，货架上的种子袋码得整整齐齐，空气里有纸袋和干货的味道。",
    afternoon: "杂货店里偶尔有人进出。皮埃尔守在柜台后，算盘搁在手边。",
    evening: "杂货店已经打烊，卷帘半落，门口只剩黄昏的影子。",
    night: "杂货店一片漆黑，门上挂着打烊的小牌。",
  },
  ranch: {
    morning: "玛妮的牧场弥漫着干草和泥土的气味。鸡在栅栏里走动，水槽边还带着晨露。",
    afternoon: "牧场上的阳光很白。偶尔能听见鸡叫，还有远处运草车的轱辘声。",
    evening: "牧场渐渐安静下来，棚屋里的灯先亮了一盏。",
    night: "牧场沉入夜色，只有偶尔一两声鸡鸣。",
  },
  saloon: {
    morning: "星之露酒馆白天很安静。桌子擦得很亮，格斯在吧台后整理杯子。",
    afternoon: "酒馆里只有稀稀落落的人。窗外的广场洒进一片午后的光。",
    evening: "酒馆到了最热闹的时候。炉火、杯盏和低谈混在一起，门口不断地有人进来。",
    night: "酒馆打烊了，椅子翻上桌面，只剩炉灰还是温的。",
  },
  forge: {
    morning: "克林特的铁匠铺里炉火已经升起，空气中有热铁和煤烟的味道。",
    afternoon: "铁匠铺很热。锤声一下一下地响着，火花偶尔溅到地上。",
    evening: "炉火小了些。克林特还在铺里，门口已经没什么客人。",
    night: "铁匠铺熄了火，只剩铁器冷却时细微的响声。",
  },
  square: {
    morning: "镇广场铺着旧石板。喷泉轻轻响着，有人路过，有人坐下晒太阳。",
    afternoon: "广场的树荫正好。偶尔能看见佩妮走过，或是莉亚坐在一边。",
    evening: "暮色中的广场静下来，路灯还没全亮，酒馆的灯光先从街角漫过来。",
    night: "广场空空的，石板映着一点窗里的光。",
  },
};

export function describeScene(scene: SceneId, period: Period): string {
  const d = SCENE_DESC[scene];
  if (typeof d === "string") return d;
  return d[period];
}
