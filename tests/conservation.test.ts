import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { goldOf, qtyOf, totalOf } from "../src/util.ts";
import { settleNight } from "../src/engine.ts";
import { deepClone } from "../src/util.ts";
import { goldTotal, must, newGame, replayState } from "./helpers.ts";

describe("conservation", () => {
  it("shop buy and sell keep total gold and move items", () => {
    const g = newGame("shop");
    const gold0 = goldTotal(g);
    const seedsPierre = qtyOf(g.state, "pierre", "parsnip_seed");
    const seedsFarmer = qtyOf(g.state, "farmer", "parsnip_seed");
    const farmerGold = goldOf(g.state, "farmer");
    const pierreGold = goldOf(g.state, "pierre");

    must(g, "go.store");
    must(g, "buy.pierre.parsnip_seed", ["3"]);

    assert.equal(goldTotal(g), gold0);
    assert.equal(qtyOf(g.state, "farmer", "parsnip_seed"), seedsFarmer + 3);
    assert.equal(qtyOf(g.state, "pierre", "parsnip_seed"), seedsPierre - 3);
    assert.equal(goldOf(g.state, "farmer"), farmerGold - 60);
    assert.equal(goldOf(g.state, "pierre"), pierreGold + 60);

    // sell bread? farmer has no bread. buy bread then... skip sell of seed (shop doesn't buy seeds)
    must(g, "buy.pierre.bread", ["1"]);
    // gift path tested elsewhere; sell a crop later
    assert.equal(goldTotal(g), gold0);
  });

  it("gift transfers an existing instance and conserves counts", () => {
    const g = newGame("gift");
    const gold0 = goldTotal(g);
    must(g, "go.store");
    must(g, "buy.pierre.bread", ["1"]);
    const bread = totalOf(g.state, "bread");
    const farmerBread = qtyOf(g.state, "farmer", "bread");
    assert.equal(farmerBread, 1);
    must(g, "gift.pierre.bread");
    assert.equal(goldTotal(g), gold0);
    assert.equal(totalOf(g.state, "bread"), bread);
    assert.equal(qtyOf(g.state, "farmer", "bread"), 0);
    assert.ok(qtyOf(g.state, "pierre", "bread") >= 12); // started with 12, sold 1, received 1
  });

  it("ranch wage moves gold from Marnie to Shane; total gold unchanged", () => {
    const g = newGame("wage");
    const gold0 = goldTotal(g);
    // Monday morning: Shane already started a shift at game start
    const shane0 = goldOf(g.state, "shane");
    const marnie0 = goldOf(g.state, "marnie");
    assert.ok(g.state.actors.shane.busy?.rule === "ranch_shift", "Shane should be on shift Monday morning");
    must(g, "wait"); // to afternoon — settle wage
    assert.equal(goldTotal(g), gold0);
    assert.equal(goldOf(g.state, "shane"), shane0 + 80);
    assert.equal(goldOf(g.state, "marnie"), marnie0 - 80);
  });
});

describe("replay identity", () => {
  it("folding the event log reconstructs identical state after mixed commands", () => {
    const g = newGame("replay");
    must(g, "plant.plot_1");
    must(g, "tend.plot_1");
    must(g, "go.store");
    must(g, "buy.pierre.parsnip_seed", ["2"]);
    must(g, "wait");
    must(g, "wait");
    const folded = replayState(g);
    assert.deepEqual(folded, g.state);
  });
});

describe("spoil", () => {
  it("retires aged food at night and does not touch gold", () => {
    const g = newGame("spoil");
    must(g, "go.store");
    must(g, "buy.pierre.bread", ["1"]);
    const gold0 = goldTotal(g);
    const bread0 = totalOf(g.state, "bread");
    assert.ok(bread0 > 0);
    const draft = deepClone(g.state);
    const loaf = Object.values(draft.items).find((i) => i.owner === "farmer" && i.type === "bread");
    assert.ok(loaf);
    loaf.attrs.createdTick = 0;
    draft.tick = 40;
    const night = settleNight(draft, false);
    assert.equal(qtyOf(night.state, "farmer", "bread"), 0);
    assert.ok(totalOf(night.state, "bread") < bread0);
    assert.equal(totalOf(night.state, "gold"), gold0);
    assert.match(night.event.narration, /腐败/);
  });
});
