import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { goldOf, qtyOf, totalOf } from "../src/util.ts";
import { fold } from "../src/ledger.ts";
import { goldTotal, must, newGame } from "./helpers.ts";

describe("simulated week with NPC policies", () => {
  it("Shane works and drinks, Gus may treat, Pierre keeps the shop, gold is conserved", () => {
    const g = newGame("sim");
    const gold0 = goldTotal(g);
    const chickens0 = totalOf(g.state, "chicken");
    const chronicle: string[] = [];

    // Farmer: minimal farm routine in mornings if at farm, otherwise just wait the week out.
    // We do a light farm routine so the world is lived-in, but the assertions are about NPCs.
    const planted: string[] = [];
    for (let i = 1; i <= 6; i++) {
      const r = must(g, `plant.plot_${i}`);
      planted.push(r.narration);
      must(g, `tend.plot_${i}`);
    }

    const snapshots: { day: number; period: string; pierre: string; shane: string; shaneGold: number; shaneBusy: string | null }[] = [];

    const snap = () => {
      snapshots.push({
        day: g.state.day,
        period: g.state.period,
        pierre: g.state.actors.pierre.scene,
        shane: g.state.actors.shane.scene,
        shaneGold: goldOf(g.state, "shane"),
        shaneBusy: g.state.actors.shane.busy?.rule ?? null,
      });
    };
    snap();

    // Advance until week end, watering each morning.
    let guard = 0;
    while (!g.state.weekEnded && guard++ < 40) {
      if (g.state.period === "morning" && g.state.actors.farmer.scene === "farm" && g.state.day >= 2 && g.state.day <= 4) {
        for (let i = 1; i <= 6; i++) {
          const plot = g.state.items[`plot_${i}`];
          if (plot?.type === "growing_plot") must(g, `tend.plot_${i}`);
        }
      }
      const r = must(g, "wait");
      chronicle.push(r.narration);
      snap();
    }

    assert.equal(g.state.weekEnded, true, "week should end");
    assert.equal(goldTotal(g), gold0, "gold conservation over a full simulated week");
    assert.equal(totalOf(g.state, "chicken"), chickens0, "chickens neither appear nor vanish");
    assert.deepEqual(fold(g.events), g.state, "replay after simulated week");

    const text = chronicle.join("\n");
    console.log("\n======= NPC 一周大事记（节选） =======");
    const interesting = g.side.chronicle
      .filter((c) => {
        const t = c.text;
        return /谢恩|格斯|皮埃尔|啤酒|工钱|蔬菜汤|牧场|杂货店/.test(t) && c.source !== "talk";
      })
      .map((c) => `第 ${c.day} 天 ${c.period}: ${c.text}`);
    console.log(interesting.join("\n"));

    // Shane worked at least once (shift start or wage)
    const worked = g.side.chronicle.some((c) => /谢恩/.test(c.text) && /工/.test(c.text));
    assert.ok(worked, "chronicle should show Shane working");

    // Shane bought beer at least once
    const drank = g.side.chronicle.some((c) => /谢恩/.test(c.text) && /啤酒/.test(c.text));
    assert.ok(drank, "chronicle should show Shane buying beer");
    // After a week of work he should have more than the starting 20 if he earned more than he drank
    assert.ok(goldOf(g.state, "shane") > 20, `Shane should have net earnings after a week of work, have ${goldOf(g.state, "shane")}`);
    assert.ok(qtyOf(g.state, "shane", "beer") > 0, "Shane should still be holding beer he bought");

    // Gus may treat: if it happened, it must be a committed gift of soup/beer
    const treat = g.side.chronicle.find((c) => c.committed && /格斯把/.test(c.text) && /谢恩/.test(c.text));
    if (treat) {
      console.log("Gus treat recorded:", treat.text);
      assert.ok(g.side.gusTreatedWeek);
    } else {
      console.log("Gus did not treat this seed/week (allowed: 'may').");
    }

    // Pierre is in the store at the start of every morning and afternoon (business periods)
    const business = snapshots.filter((s) => s.period === "morning" || s.period === "afternoon");
    assert.ok(business.length > 0);
    for (const s of business) {
      assert.equal(s.pierre, "store", `Pierre must keep the shop on day ${s.day} ${s.period}`);
    }

    // Shane should have been busy on at least one morning
    assert.ok(
      snapshots.some((s) => s.period === "morning" && s.shaneBusy === "ranch_shift") ||
        snapshots.some((s) => s.shaneGold > 20),
      "Shane should work a ranch shift",
    );

    void text;
  });
});
