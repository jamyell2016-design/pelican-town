import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fold } from "../src/ledger.ts";
import { assertInvariants } from "../src/ledger.ts";
import { totalOf } from "../src/util.ts";
import { must, newGame } from "./helpers.ts";

describe("event-log replay", () => {
  it("replays to an identical world after gifts, wages, shops and a night", () => {
    const g = newGame("replay2");
    must(g, "go.store");
    must(g, "buy.pierre.bread");
    must(g, "go.ranch");
    must(g, "gift.marnie.bread");
    must(g, "wait");
    must(g, "wait");
    must(g, "wait"); // through night to Tuesday
    assertInvariants(g.state);
    const folded = fold(g.events);
    assert.deepEqual(folded, g.state);
    assert.equal(totalOf(folded, "gold"), folded.goldAtGenesis);
  });
});
