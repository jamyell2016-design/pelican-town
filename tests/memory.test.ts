import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addMemory, recallFor } from "../src/core/world.ts";
import { reflect } from "../src/systems/memory.ts";
import { makeSim } from "./helpers.ts";

const mem = (people: string[], importance: number, valence = 0, tags: string[] = []) => ({ text: `关于${people.join(",")}`, importance, valence, people, tags, location: "saloon", source: "self" as const });

describe("记忆策略", () => {
  it("generative：检索优先相关、重要的记忆", async () => {
    const sim = await makeSim();
    addMemory(sim, "gus", mem(["pierre"], 2));
    addMemory(sim, "gus", mem(["shane"], 3));
    addMemory(sim, "gus", mem(["clint"], 9));
    const top = recallFor(sim, "gus", { people: ["shane"] }, 2);
    assert.deepEqual(top.map((m) => m.people[0]), ["shane", "clint"]);
  });

  it("generative：超出容量时遗忘最不重要的", async () => {
    const sim = await makeSim({ config: { memory: { capacity: 3 } } });
    for (const imp of [5, 1, 7, 6]) addMemory(sim, "gus", mem(["shane"], imp));
    assert.deepEqual(sim.world.chars.gus!.memories.map((m) => m.importance), [5, 7, 6]);
  });

  it("可以按角色换记忆策略（recent = 只留最近 N 条）", async () => {
    const sim = await makeSim({ config: { memory: { capacity: 2, strategy: "recent" } } });
    for (const imp of [9, 1, 2]) addMemory(sim, "gus", mem(["shane"], imp));
    assert.deepEqual(sim.world.chars.gus!.memories.map((m) => m.importance), [1, 2]);
  });
});

describe("反思", () => {
  it("把情感最强烈的对象归纳为信念，并影响关系；同向信念不重复记", async () => {
    const sim = await makeSim();
    for (let i = 0; i < 4; i++) addMemory(sim, "shane", mem(["gus"], 6, 0.8));
    addMemory(sim, "shane", mem(["pierre"], 3, -0.2));
    const before = sim.world.rel["shane>gus"]!.dims.affinity!;
    reflect(sim, "shane");
    const c = sim.world.chars.shane!;
    assert.equal(c.beliefs.length, 1);
    assert.equal(c.beliefs[0]!.about, "gus");
    assert.ok(c.beliefs[0]!.valence > 0);
    assert.ok(sim.world.rel["shane>gus"]!.dims.affinity! > before, "正面信念提高好感");
    const lines = sim.world.chronicle.filter((e) => e.kind === "reflection").length;
    reflect(sim, "shane");
    assert.equal(sim.world.chronicle.filter((e) => e.kind === "reflection").length, lines);
  });
});
