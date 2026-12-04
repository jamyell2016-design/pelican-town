import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DEFAULT_PACK, Simulation, type SimOptions } from "../src/simulation.ts";

export const ROOT = resolve(import.meta.dirname, "..");
export const EMILY_PACK = join(ROOT, "content/packs/newcomer-emily");
export const RAINY_PACK = join(ROOT, "content/packs/rainy-days");
export { DEFAULT_PACK };

/** 在临时目录里写一个内容包：键是相对路径，值是 YAML 文本。 */
export function tmpPack(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "pelican-pack-"));
  for (const [rel, text] of Object.entries(files)) {
    const f = join(dir, rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
  return dir;
}

export function makeSim(o: SimOptions = {}): Promise<Simulation> {
  return Simulation.create({ seed: 1, ...o });
}

/** 一个很小的包：两个人住同一处，一个单拍故事片，用来精确测试导演。 */
export const TINY = {
  "pack.yaml": "id: tiny\n",
  "config.yaml": `
director: { newArcChancePerDay: 1, maxStoryletsPerDay: 1, defaultBeatSlots: [morning] }
calendar:
  slots: [{ id: morning, name: 上午 }, { id: night, name: 夜里, social: false }]
`,
  "locations.yaml": "locations:\n  - { id: home, name: 小屋, tags: [public] }\n",
  "characters/a.yaml": `
id: a
name: 阿甲
tags: [adult, brave]
traits: { sociability: 80, warmth: 80, pride: 20 }
home: home
schedule: { default: { morning: home, night: home } }
relationships: { b: { affinity: 50, trust: 60 } }
`,
  "characters/b.yaml": `
id: b
name: 阿乙
tags: [adult]
traits: { sociability: 60, warmth: 60, pride: 30 }
home: home
schedule: { default: { morning: home, night: home } }
relationships: { a: { affinity: 40, trust: 50 } }
`,
  "actions/chat.yaml": `
id: chat
name: 闲聊
tags: [warm]
utility: { base: 1 }
outcomes:
  - id: ok
    text: ["{actor}和{target}聊天。"]
    importance: 6
    valence: 0.8
    tags: [warm]
    effects: [{ rel: { affinity: 2, mutual: true } }]
`,
  "arcs/two_step.yaml": `
id: two_step
title: 两步走
roles:
  hero: { cast: { tag: { who: $self, has: brave } } }
  friend: { cast: { rel: { from: $hero, to: $self, dim: affinity, gte: 30 } } }
beats:
  - id: one
    title: 第一拍
    participants: [$hero, $friend]
    location: home
    gapDays: [0, 0]
    mustHappen: "{hero}约{friend}"
    text: ["{hero}约了{friend}。"]
    choice:
      chooser: $friend
      options:
        - { id: yes, label: 答应, utility: { base: 1 }, text: ["好啊"], effects: [{ arcVar: { key: score, add: 1 } }] }
        - { id: no, label: 拒绝, utility: { base: 1 }, text: ["不了"] }
  - id: two
    title: 第二拍
    participants: [$hero, $friend]
    location: home
    gapDays: [1, 1]
    skipUnless: { arcVar: { key: score, gte: 1 } }
    mustHappen: "{hero}和{friend}见面"
    text: ["{hero}和{friend}见了面。"]
endings:
  - { id: good, title: 好结局, when: { arcVar: { key: score, gte: 1 } }, text: ["好。"] }
  - { id: bad, title: 坏结局, text: ["坏。"] }
`,
};
