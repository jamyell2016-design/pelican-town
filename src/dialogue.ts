import { PERIOD_NAME, SCENE_NAME } from "./catalog.ts";
import type { ActorId, Period, SceneId, WorldState } from "./types.ts";
import { getRel } from "./util.ts";
import type { SideState } from "./types.ts";

const LINES: Record<Exclude<ActorId, "farmer">, (ctx: Ctx) => string[]> = {
  pierre: (c) =>
    c.scene === "store" && (c.period === "morning" || c.period === "afternoon")
      ? [
          "皮埃尔擦了擦柜台：「今天的种子都是新到的。防风草最稳妥，新手也种得活。」",
          "皮埃尔推了推眼镜：「卖给我的作物，我按定价收，概不还价——这是店规。」",
          c.rel >= 20
            ? "皮埃尔看了你一眼：「你最近田里还顺利吧？缺种子就直接说。」"
            : "皮埃尔点点头：「随便看看。买了就算数，账上不会错。」",
        ]
      : [
          "皮埃尔难得从店里出来，神情轻松了些：「店关门了，才有空出来走一走。」",
          "皮埃尔说：「经营一家店，比看上去要累。」",
        ],
  marnie: (c) =>
    [
      c.scene === "ranch"
        ? "玛妮拍了拍围裙：「牧场的日子就是这样，鸡要喂，草要备。谢恩要是在，就让他多干点儿。」"
        : "玛妮笑了笑：「难得离开牧场一会儿。」",
      c.rel >= 25 ? "玛妮放软了声音：「你要是缺干草，过来找我就好。」" : "玛妮点头：「有事再来牧场吧。」",
      "玛妮望向远处：「谢恩那孩子别总往酒馆跑就好。」",
    ],
  shane: (c) =>
    [
      c.period === "evening" && c.scene === "saloon"
        ? c.rel >= 20
          ? "谢恩端着杯子，含混地说：「……你也来了。随便坐。」"
          : "谢恩看了你一眼，又把视线放回杯底：「……干嘛。」"
        : "谢恩把双手插在口袋里：「有话快说。我一会儿还得干活。」",
      goldish(c) < 40
        ? "谢恩嘀咕：「工钱还没下来的时候，日子总是紧的。」"
        : "谢恩哼了一声：「反正就这样。」",
    ],
  gus: (c) =>
    [
      c.scene === "saloon"
        ? "格斯擦着杯子：「想喝点儿什么就说。晚上人才热闹。」"
        : "格斯笑道：「我得回去看店。」",
      c.rel >= 20
        ? "格斯压低声音：「谢恩要是又坐在角落里，我会看着他的。」"
        : "格斯说：「酒馆的门对谁都开着——只要还在营业。」",
    ],
  clint: () => [
    "克林特从炉火旁抬起头：「……嗯。要把工具升级的话，带上铜矿石和金子。」",
    "克林特又低下头去：「我说话不多。东西做好会给你。」",
  ],
  leah: (c) =>
    [
      "莉亚手里转着一块木头：「我喜欢把看到的东西雕下来。做好了会挂出来卖。」",
      c.rel >= 20 ? "莉亚笑了：「你要是路过，可以看看我的新作品。」" : "莉亚点点头：「广场的光线正好。」",
    ],
  penny: (c) =>
    [
      "佩妮合上书：「如果你愿意，我可以给你上课。课酬只要一点金子。」",
      c.rel >= 20
        ? "佩妮轻轻说：「谢谢你愿意停下来跟我说话。」"
        : "佩妮笑得很浅：「我没什么特别的事。」",
    ],
  lewis: (c) =>
    [
      "刘易斯整了整衣领：「春天的第一周，是镇上一年的开头。好好过。」",
      c.rel >= 25
        ? "刘易斯说：「玛妮最近还好吗？我总该去牧场看看的。」"
        : "刘易斯点头：「有什么事，到广场来找我就行。」",
    ],
};

interface Ctx {
  period: Period;
  scene: SceneId;
  rel: number;
  gold: number;
}

function goldish(_c: Ctx): number {
  return _c.gold;
}

export function talkTo(
  state: WorldState,
  side: SideState,
  target: ActorId,
): { text: string; error?: string } {
  if (target === "farmer") return { text: "", error: "不能和自己说话。" };
  if (!state.actors[target]) return { text: "", error: "没有这个人。" };
  if (state.actors.farmer.scene !== state.actors[target].scene) {
    return { text: "", error: `${target}不在这里。` };
  }
  const fn = LINES[target as Exclude<ActorId, "farmer">];
  if (!fn) return { text: "", error: "没有这个人。" };
  const ctx: Ctx = {
    period: state.period,
    scene: state.actors.farmer.scene,
    rel: getRel(side.relationships, target, "farmer"),
    gold: 0,
  };
  // peek target gold only for flavor about themselves — do not invent trades
  ctx.gold = 0;
  for (const it of Object.values(state.items)) {
    if (it.owner === target && it.type === "gold") ctx.gold = it.qty;
  }
  const lines = fn(ctx).filter(Boolean);
  const key = `${state.tick}:${target}`;
  const used = side.talksThisPeriod.filter((t) => t.startsWith(`${state.tick}:${target}`)).length;
  const text = lines[used % lines.length] ?? lines[0]!;
  void SCENE_NAME;
  void PERIOD_NAME;
  return { text };
}
