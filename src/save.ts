import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { LedgerEvent, SideState } from "./types.ts";
import type { SaveBundle } from "./bundle.ts";
export type { SaveBundle } from "./bundle.ts";
import { fold } from "./ledger.ts";
import { initialSide } from "./genesis.ts";

export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DEFAULT_SAVES_DIR = path.join(PROJECT_ROOT, "saves");

export function resolveSaveId(cliSave?: string): string {
  return cliSave || process.env.PELICAN_SAVE || "default";
}

export function resolveSaveDir(saveId: string): string {
  if (path.isAbsolute(saveId)) return saveId;
  const env = process.env.PELICAN_SAVE;
  // If env is an absolute path and no explicit id was a path, still allow ids under saves/
  if (env && path.isAbsolute(env) && env === saveId) return env;
  return path.join(DEFAULT_SAVES_DIR, saveId);
}

export function loadSave(saveId: string): SaveBundle | null {
  const dir = resolveSaveDir(saveId);
  const evPath = path.join(dir, "events.jsonl");
  if (!fs.existsSync(evPath)) return null;
  const raw = fs.readFileSync(evPath, "utf8");
  const events: LedgerEvent[] = raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l) as LedgerEvent);
  if (events.length === 0) return null;
  let side: SideState = initialSide();
  const sidePath = path.join(dir, "side.json");
  if (fs.existsSync(sidePath)) side = JSON.parse(fs.readFileSync(sidePath, "utf8")) as SideState;
  const state = fold(events);
  return { id: saveId, dir, events, side, state };
}

export function writeSave(bundle: SaveBundle): void {
  fs.mkdirSync(bundle.dir, { recursive: true });
  const evPath = path.join(bundle.dir, "events.jsonl");
  const tmp = evPath + ".tmp";
  const body = bundle.events.map((e) => JSON.stringify(e)).join("\n") + (bundle.events.length ? "\n" : "");
  fs.writeFileSync(tmp, body, "utf8");
  fs.renameSync(tmp, evPath);
  fs.writeFileSync(path.join(bundle.dir, "side.json"), JSON.stringify(bundle.side, null, 2), "utf8");
}

export function appendAndSave(bundle: SaveBundle, events: LedgerEvent[], side?: SideState): void {
  bundle.events.push(...events);
  if (side) bundle.side = side;
  bundle.state = fold(bundle.events);
  writeSave(bundle);
}
