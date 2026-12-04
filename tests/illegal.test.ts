import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { goldOf, qtyOf } from "../src/util.ts";
import { goldTotal, must, newGame, run } from "./helpers.ts";

describe("illegal actions are rejected and do not change the ledger", () => {
  it("rejects buying when the farmer is not in the shop", () => {
    const g = newGame("ill-scene");
    const snap = structuredClone(g.state);
    const gold0 = goldTotal(g);
    const r = run(g, "buy.pierre.parsnip_seed");
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /杂货店|买/);
    assert.deepEqual(g.state, snap);
    assert.equal(goldTotal(g), gold0);
  });

  it("rejects buying when Pierre is absent or the shop is closed", () => {
    const g = newGame("ill-closed");
    // skip to evening: Pierre's policy leaves the shop
    must(g, "wait"); // afternoon
    must(g, "wait"); // evening
    assert.equal(g.state.period, "evening");
    must(g, "go.store");
    const snap = structuredClone(g.state);
    const r = run(g, "buy.pierre.parsnip_seed");
    assert.equal(r.ok, false);
    assert.ok(r.error);
    assert.deepEqual(g.state, snap);
  });

  it("rejects buying without enough gold", () => {
    const g = newGame("ill-gold");
    must(g, "go.ranch");
    // chicken costs 800, farmer has 500
    const snap = structuredClone(g.state);
    const r = run(g, "buy.marnie.chicken");
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /金/);
    assert.deepEqual(g.state, snap);
    assert.equal(goldOf(g.state, "farmer"), 500);
  });

  it("rejects gifting a person who is not in the same scene", () => {
    const g = newGame("ill-gift");
    must(g, "go.store");
    must(g, "buy.pierre.bread");
    const snap = structuredClone(g.state);
    const r = run(g, "gift.shane.bread");
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /不在这里/);
    assert.deepEqual(g.state, snap);
  });

  it("rejects ranch_shift when the farmer is not authorized", () => {
    const g = newGame("ill-auth");
    must(g, "go.ranch");
    const snap = structuredClone(g.state);
    const r = run(g, "work.ranch");
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /授权/);
    assert.deepEqual(g.state, snap);
  });

  it("rejects planting off the farm and harvesting before due", () => {
    const g = newGame("ill-plant");
    must(g, "go.square");
    let r = run(g, "plant.plot_1");
    assert.equal(r.ok, false);
    must(g, "go.farm");
    must(g, "plant.plot_1");
    r = run(g, "harvest.plot_1");
    assert.equal(r.ok, false);
    assert.match(r.error ?? "", /还没长成/);
    assert.equal(qtyOf(g.state, "farmer", "parsnip"), 0);
  });
});
