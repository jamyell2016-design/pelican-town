import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startNewGame, cmdDo, cmdWait } from "../src/game.ts";
import type { SaveBundle } from "../src/save.ts";
import type { CommandResult } from "../src/types.ts";
import { fold } from "../src/ledger.ts";
import { totalOf } from "../src/util.ts";

export function tempSave(prefix = "t"): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), `pelican-${prefix}-`));
}

export function newGame(prefix = "t"): SaveBundle {
  const dir = tempSave(prefix);
  const { bundle } = startNewGame(dir, 0x51e1ca70);
  return bundle;
}

export function goldTotal(bundle: SaveBundle): number {
  return totalOf(bundle.state, "gold");
}

export function replayState(bundle: SaveBundle) {
  return fold(bundle.events);
}

export function run(bundle: SaveBundle, action: string, extra: string[] = []): CommandResult {
  if (action === "wait") return cmdWait(bundle);
  return cmdDo(bundle, action, extra);
}

export function must(bundle: SaveBundle, action: string, extra: string[] = []): CommandResult {
  const r = run(bundle, action, extra);
  if (!r.ok) {
    throw new Error(`action failed: ${action} ${extra.join(" ")} — ${r.error}\n${r.narration}`);
  }
  return r;
}
