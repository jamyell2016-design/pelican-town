import type { SaveBundle } from "./bundle.ts";
import {
  cmdActions as playActions,
  cmdDo as playDo,
  cmdLog as playLog,
  cmdStatus as playStatus,
  cmdWait as playWait,
  startNewGame as startSession,
} from "./play.ts";
import { loadSave, resolveSaveDir, writeSave } from "./save.ts";
import type { CommandResult } from "./types.ts";

export type { SaveBundle } from "./bundle.ts";
export { resolveSaveId } from "./save.ts";
export {
  INTRO,
  formatActions,
  formatStatus,
  publicStatus,
  recap,
  renderHuman,
} from "./narrate.ts";
export { endPeriod, listPlayerActions, replayEquals, runNpcPolicies } from "./play.ts";

export function startNewGame(saveId: string, seed?: number): { bundle: SaveBundle; result: CommandResult; intro: string } {
  const started = startSession(saveId, seed);
  started.bundle.id = saveId;
  started.bundle.dir = resolveSaveDir(saveId);
  writeSave(started.bundle);
  return started;
}

export function requireSave(saveId: string): SaveBundle {
  const b = loadSave(saveId);
  if (!b) throw new Error(`没有找到存档「${saveId}」。先运行 pelican new ${saveId === "default" ? "" : saveId}`.trim());
  return b;
}

export function cmdStatus(bundle: SaveBundle): CommandResult {
  return playStatus(bundle);
}

export function cmdActions(bundle: SaveBundle): CommandResult {
  return playActions(bundle);
}

export function cmdLog(bundle: SaveBundle, day?: number): CommandResult {
  return playLog(bundle, day);
}

export function cmdDo(bundle: SaveBundle, actionId: string, extra: string[] = []): CommandResult {
  const result = playDo(bundle, actionId, extra);
  writeSave(bundle);
  return result;
}

export function cmdWait(bundle: SaveBundle): CommandResult {
  const result = playWait(bundle);
  writeSave(bundle);
  return result;
}
