/** Shared save-bundle type. No filesystem dependency. */
import type { LedgerEvent, SideState, WorldState } from "./types.ts";

export interface SaveBundle {
  id: string;
  dir: string;
  events: LedgerEvent[];
  side: SideState;
  state: WorldState;
}
