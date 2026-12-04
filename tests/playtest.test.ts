import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cmdLog } from "../src/game.ts";
import { goldOf, qtyOf } from "../src/util.ts";
import { fold } from "../src/ledger.ts";
import { goldTotal, must, newGame } from "./helpers.ts";
import type { SaveBundle } from "../src/save.ts";
import type { CommandResult } from "../src/types.ts";

export interface TranscriptLine {
  cmd: string;
  ok: boolean;
  narration: string;
}

/** Competent week-1 path: plant Mon, water daily, harvest & sell Fri, be at the saloon Fri evening. */
export function playCompetentWeek(print = false): { bundle: SaveBundle; transcript: TranscriptLine[]; last: CommandResult } {
  const bundle = newGame("playtest");
  const transcript: TranscriptLine[] = [];
  const log = (cmd: string, r: CommandResult) => {
    const line = { cmd, ok: r.ok, narration: r.narration };
    transcript.push(line);
    if (print) {
      console.log("\n>>> " + cmd);
      console.log(r.narration.trim());
    }
    if (!r.ok) throw new Error(`${cmd} failed: ${r.error}`);
    return r;
  };

  const doN = (id: string, extra: string[] = []) => log(`do ${id}${extra.length ? " " + extra.join(" ") : ""}`, must(bundle, id, extra));
  const wait = (note = "wait") => log(note, must(bundle, "wait"));

  // Monday: plant and water all six plots
  for (let i = 1; i <= 6; i++) doN(`plant.plot_${i}`);
  for (let i = 1; i <= 6; i++) doN(`tend.plot_${i}`);
  wait("wait → 周一下午");
  wait("wait → 周一傍晚");
  wait("wait → 周二上午");

  // Tue, Wed, Thu: water and sleep
  for (const label of ["周二", "周三", "周四"]) {
    for (let i = 1; i <= 6; i++) doN(`tend.plot_${i}`);
    wait(`wait → ${label}下午`);
    wait(`wait → ${label}傍晚`);
    wait(`wait → 次日上午`);
  }

  // Friday morning: harvest, sell at Pierre's
  assert.equal(bundle.state.day, 5);
  assert.equal(bundle.state.period, "morning");
  for (let i = 1; i <= 6; i++) doN(`harvest.plot_${i}`);
  const crop = qtyOf(bundle.state, "farmer", "parsnip");
  assert.equal(crop, 6, "tended parsnips should be full quality");
  doN("go.store");
  assert.equal(bundle.state.actors.pierre.scene, "store", "Pierre must be in the shop in business hours");
  doN("sell.pierre.parsnip", ["6"]);
  assert.equal(goldOf(bundle.state, "farmer"), 710);
  assert.equal(bundle.state.flags.cropSold, true);

  wait("wait → 周五下午");
  wait("wait → 周五傍晚");
  doN("go.saloon");
  assert.equal(bundle.state.day, 5);
  assert.equal(bundle.state.period, "evening");
  assert.equal(bundle.state.actors.farmer.scene, "saloon");
  assert.equal(bundle.state.flags.fridaySaloon, true);
  doN("talk.gus");

  // Play out the rest of the week to the Sunday-night recap
  wait("wait → 周六上午");
  wait("wait → 周六下午");
  wait("wait → 周六傍晚");
  wait("wait → 周日上午");
  wait("wait → 周日下午");
  wait("wait → 周日傍晚");
  const last = wait("wait → 周日夜里（一周结束）");

  return { bundle, transcript, last };
}

describe("scripted week-1 playtest", () => {
  it("a competent path wins the stated goal by Sunday evening", () => {
    const { bundle, last } = playCompetentWeek(true);
    const goal = last.status.goal;
    assert.equal(bundle.state.weekEnded, true);
    assert.equal(goal.cropSold, true, "crop sold");
    assert.equal(goal.goldReached, true, `gold reached, have ${goal.gold}`);
    assert.equal(goal.fridaySaloon, true, "Friday saloon");
    assert.equal(goal.complete, true, "goal complete");
    assert.ok(goldOf(bundle.state, "farmer") >= 600);
    // replay still identical after a full week
    assert.deepEqual(fold(bundle.events), bundle.state);
    // gold conserved across the week
    assert.equal(goldTotal(bundle), bundle.state.goldAtGenesis);
    const log = cmdLog(bundle);
    assert.ok(log.narration.includes("防风草") || log.narration.includes("卖"));
    console.log("\n======= 一周结果 =======");
    console.log(goal.text);
    console.log(`持有金子：${goldOf(bundle.state, "farmer")}`);
    console.log(last.status.weekEnded ? "第一周已结束。" : "尚未结束");
    console.log(goal.complete ? "目标：成功" : "目标：未完成");
  });
});
