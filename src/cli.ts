#!/usr/bin/env tsx
import { cmdActions, cmdDo, cmdLog, cmdStatus, cmdWait, requireSave, startNewGame } from "./game.ts";
import { resolveSaveId } from "./save.ts";
import type { CommandResult } from "./types.ts";

const HELP = `鹈鹕镇  ——  文字版生活模拟（春 1 年 · 第一周）

用法：
  pnpm pelican <命令> [参数]
  npx tsx src/cli.ts <命令> [参数]

命令：
  new [存档名]          开始新一周。默认存档名为 default。
  status                查看日期、时段、地点、体力、金子、行囊、田地、目标和在场的人
  actions               列出此刻合法的行动（含稳定编号）
  do <行动编号> [参数]   执行一项行动。同一时段可做多件事，直到 wait 或耗时行动
  wait                  进入下个时段；夜里会休息、作物会生长，然后到第二天上午
  log [--day N]         阅读已经记账的大事记
  help                  显示本说明

通用选项：
  --json                以 JSON 输出（给机器人或脚本用）
  --save 存档名         指定存档。也可用环境变量 PELICAN_SAVE

例子：
  pnpm pelican new
  pnpm pelican status
  pnpm pelican do plant.plot_1
  pnpm pelican do tend.plot_1
  pnpm pelican do go.store
  pnpm pelican do buy.pierre.parsnip_seed 3
  pnpm pelican do sell.pierre.parsnip 6
  pnpm pelican do gift.shane.beer
  pnpm pelican do talk.shane
  pnpm pelican wait

本周目标：周日傍晚前，收获并卖出至少一株作物，持有至少 600 金，并在周五傍晚出现在酒馆。

架构要点：金子和物品只能通过已发布的规则变更；对话不移动物品；NPC 的选择由规则策略做出，引擎只负责判决和结算。
`;

function parseArgs(argv: string[]): {
  cmd: string;
  rest: string[];
  json: boolean;
  save?: string;
  day?: number;
} {
  const args = argv.slice(2);
  let json = false;
  let save: string | undefined;
  let day: number | undefined;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === "--json") json = true;
    else if (a === "--save") {
      save = args[++i];
    } else if (a.startsWith("--save=")) {
      save = a.slice("--save=".length);
    } else if (a === "--day") {
      day = Number(args[++i]);
    } else if (a.startsWith("--day=")) {
      day = Number(a.slice("--day=".length));
    } else if (a.startsWith("--")) {
      rest.push(a);
    } else {
      rest.push(a);
    }
  }
  const cmd = rest.shift() ?? "help";
  return { cmd, rest, json, save, day };
}

function emit(result: CommandResult, json: boolean, human?: string): void {
  if (json) {
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
    return;
  }
  const text = human ?? result.narration;
  process.stdout.write(text.trimEnd() + "\n");
}

function fail(message: string, json: boolean, extra?: Partial<CommandResult>): never {
  if (json) {
    const body: CommandResult = {
      ok: false,
      status: extra?.status ?? emptyStatus(),
      narration: "",
      actions: extra?.actions ?? [],
      events: [],
      error: message,
    };
    process.stdout.write(JSON.stringify(body, null, 2) + "\n");
  } else {
    process.stderr.write(message + "\n");
  }
  process.exitCode = 1;
  process.exit();
}

function emptyStatus(): CommandResult["status"] {
  return {
    day: 0,
    weekday: "",
    period: "morning",
    periodName: "",
    season: "spring",
    year: 1,
    tick: 0,
    scene: "farm",
    sceneName: "农场",
    stamina: { current: 0, cap: 100 },
    gold: 0,
    inventory: [],
    plots: [],
    present: [],
    relationships: [],
    goal: {
      cropSold: false,
      goldReached: false,
      fridaySaloon: false,
      gold: 0,
      complete: false,
      weekEnded: false,
      text: "",
    },
    weekEnded: false,
  };
}

async function main(): Promise<void> {
  const { cmd, rest, json, save: saveFlag, day } = parseArgs(process.argv);
  const saveId = resolveSaveId(saveFlag);

  if (cmd === "help" || cmd === "-h" || cmd === "--help") {
    if (json) {
      process.stdout.write(JSON.stringify({ ok: true, help: HELP, narration: HELP, actions: [], events: [] }) + "\n");
    } else {
      process.stdout.write(HELP);
    }
    return;
  }

  if (cmd === "new") {
    const id = rest[0] ? resolveSaveId(rest[0]) : saveId;
    const started = startNewGame(id);
    emit(started.result, json, json ? undefined : started.result.narration);
    return;
  }

  let bundle;
  try {
    bundle = requireSave(saveId);
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e), json);
  }

  if (cmd === "status") {
    emit(cmdStatus(bundle), json);
    return;
  }
  if (cmd === "actions") {
    emit(cmdActions(bundle), json);
    return;
  }
  if (cmd === "log") {
    const d = day ?? (rest[0] && /^\d+$/.test(rest[0]) ? Number(rest[0]) : undefined);
    emit(cmdLog(bundle, d), json);
    return;
  }
  if (cmd === "wait") {
    emit(cmdWait(bundle), json);
    return;
  }
  if (cmd === "do") {
    const actionId = rest[0];
    if (!actionId) fail("用法：pelican do <行动编号> [参数]", json);
    const extra = rest.slice(1);
    emit(cmdDo(bundle, actionId, extra), json);
    return;
  }

  fail(`未知命令：${cmd}。输入 pelican help 查看说明。`, json);
}

main().catch((e) => {
  process.stderr.write((e instanceof Error ? e.stack ?? e.message : String(e)) + "\n");
  process.exit(1);
});
