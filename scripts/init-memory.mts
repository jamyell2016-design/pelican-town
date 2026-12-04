/** 生成每个 NPC 的初始记忆文档：npc-memory/<npc>/{profile,relationships,memories}.md（已存在则不覆盖） */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NPCS } from "../src/types.ts";
import { MarkdownMemoryStore, initialProfile, initialRelationships } from "../src/npc/memory.ts";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const store = new MarkdownMemoryStore(path.resolve(process.argv[2] ?? path.join(ROOT, "npc-memory")));
for (const id of NPCS) await store.init(id, { profile: initialProfile(id), relationships: initialRelationships(id) });
console.log("ok", store.root);
