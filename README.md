# 鹈鹕镇 v2 —— 可扩展的角色社交模拟与剧情生成引擎

一个离线可跑的"小镇社交模拟器"：镇民按日程活动、彼此社交、积累记忆和看法；故事导演在合适的时候挑选演员、推进剧情弧；自发的冲突和亲近如果足够"热"，会被晋升为新的剧情弧。最终输出一份小镇编年史。

v2 的核心目标是**扩展性**：加角色、加地点、加行动、加剧情都只写 YAML，不改代码；需要新规则时写一个插件，在注册表里注册算子或系统即可。LLM 是可选的增强层，没有网络、没有 key 时一律回退到模板文本，结果可复现。

## 快速开始

需要 Node ≥ 20 和 pnpm（npm 也行）。

```bash
pnpm install
pnpm sim -- --days 14 --seed 7                        # 模拟两周，打印编年史
pnpm sim -- --days 28 --pack content/packs/newcomer-emily --pack content/packs/rainy-days
pnpm sim -- --days 28 --format markdown --out chronicle.md
pnpm sim -- --days 7 --save save.json && pnpm sim -- --days 7 --load save.json   # 存档/读档
pnpm validate -- --pack content/packs/newcomer-emily  # 只校验内容
pnpm pelican list arcs                                # 列出注册表里的内容
pnpm test && pnpm typecheck
```

相同的 `--seed` 和内容，结果完全相同；存档后继续跑，与一口气跑完的结果也相同（有测试保证）。

## 编年史样例（`--days 28 --seed 7` 节选）

```
════ 春 · 第2天（周二） ════
  上午　 【剧情弧开启】《小屋里的作品》——莉亚（artist）、佩妮（friend）、刘易斯（patron）
  　　　 《小店的难处》· 柜台前的寒暄：刘易斯来杂货店买咖啡，皮埃尔一边找零一边叹起了生意难做。
        刘易斯：「作为镇长，我得一碗水端平嘛。」
  　　　 【结局·各怀心思】《小店的难处》刘易斯走后，皮埃尔盯着门口看了好一会儿。
  傍晚　 《戒酒的承诺》· 劝说：玛妮在星之果实酒馆拉了把椅子坐到谢恩旁边，开门见山地提起了喝酒的事。
        谢恩：「……行。我试试。别指望太多。」
……
──── 小结 ────
完成的剧情：
  · 《戒酒的承诺》（谢恩、玛妮）→ 摔倒了也有人扶，第1–7天
  ✦ 《玛妮与谢恩的心结》（玛妮、谢恩）→ 结下了梁子，第7–11天
  · 《不能说的约会》（刘易斯、玛妮、皮埃尔）→ 秘密还是秘密，第13–17天
涌现晋升的新剧情弧：《玛妮与谢恩的心结》、《谢恩和玛妮越走越近》、《克林特和刘易斯越走越近》
```

`✦` 表示这条剧情弧不是预先写好的，而是由模拟中自发发生的事件晋升而来。

## 架构

```
┌─────────────────────────── 内容包（YAML，数据驱动） ───────────────────────────┐
│ characters / locations / actions / arcs / storylets / emergent / facts / ...    │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                │ 加载、按 id 覆盖、校验
┌───────────────▼──────────── 注册表 Registries（全部可被插件替换/扩展） ─────────┐
│ 内容：characters locations actions arcs emergent facts festivals relationships  │
│ 算子：conditions effects   策略：memoryStrategies   LLM：providers               │
│ 流水线：systems            输出：renderers                                       │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                │
┌───────────────▼──────── 系统流水线（按 order 执行）＋ 事件总线 EventBus ─────────┐
│  5 calendar   10 schedule   20 director   30 social   40 reflection             │
│  50 emergent  90 decay      （插件可插入任意 order，如天气 1、避雨 11）           │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                │ 读写
┌───────────────▼──────────────── WorldState（纯 JSON，可存档） ───────────────────┐
│ 时间、角色状态（位置/心情/特质/标签/记忆/信念）、关系图、剧情弧实例、事件、编年史、RNG │
└─────────────────────────────────────────────────────────────────────────────────┘
       导演/涌现需要"演"台词时 → 人格 Agent（BeatContract）→ LlmRouter → provider 或模板
```

### 模块地图

| 路径 | 作用 |
|---|---|
| `src/core/types.ts` | 所有数据结构（内容定义、世界状态、事件）的类型 |
| `src/core/registry.ts` | 通用注册表：`register`（可覆盖）、`registerUnique`、`remove`、`sourceOf` |
| `src/core/bus.ts` | 事件总线：`on` / `emit` / `emitSync` |
| `src/core/plugin.ts` | 扩展点接口：`Plugin`、`System`、`ConditionOp`、`EffectOp`、`MemoryStrategy` 等 |
| `src/core/world.ts` | 世界状态的读写工具：时间、关系读写（每日上限、上下限、递减收益、关系下限）、心情、记忆 |
| `src/core/conditions.ts` / `effects.ts` | 内置条件算子与效果算子 |
| `src/core/utility.ts` | 效用打分（行动选择、剧情选择、结果权重共用） |
| `src/core/text.ts` | 模板渲染：`{actor}`、`{role}`、`{role.phrase}`、`{loc}`、变量 |
| `src/core/content.ts` / `validate.ts` | 内容包加载、覆盖、禁用、依赖；引用与算子校验 |
| `src/core/config.ts` | 默认配置与深合并 |
| `src/systems/*.ts` | 日历、日程、故事导演、社交、记忆/反思、涌现、衰减 |
| `src/persona/improviser.ts` | 人格 Agent：在节拍契约内即兴，输出非法时回退模板 |
| `src/llm/router.ts` / `providers.ts` | LLM 网关（按序尝试、每日预算、超时、缓存）与内置 provider |
| `src/chronicle/renderers.ts` | 编年史渲染：text / markdown / json，以及小结 |
| `src/simulation.ts` | 把以上组装起来：`Simulation.create()`、`runDays()`、`render()`、`snapshot()` |
| `src/cli.ts` | 命令行 |
| `content/base/` | 基础内容包（八位镇民） |
| `content/packs/` | 两个示例扩展包 |
| `plugins/` | 示例代码插件（DeepSeek provider） |

### 加载顺序

`Simulation.create()` 依次：

1. 注册内置算子、记忆策略、provider、渲染器、系统；
2. 读取所有包的 `pack.yaml` 和 `config.yaml`，检查 `requires`，深合并配置；
3. 按顺序执行插件（包里 `plugins:` 声明的和 `--plugin` 传入的）的 `setup()`——此时内容还没加载，插件可以注册新算子供内容使用；
4. 按包顺序加载内容，后加载的同 id 定义覆盖前面的，`disabled: true` 删除；
5. 校验：所有角色/地点/事实引用存在，所有条件/效果算子已注册，剧情弧结构合法；任何错误都会带文件路径报出来；
6. 创建 LLM 网关和世界状态（或从存档恢复）。

### 每天的流水线

- `onDayStart`：日历推进 → 日程变体判定 → 导演检查剧情触发并选角；
- 每个时段（上午 / 下午 / 傍晚 / 夜里）`onSlot`：日程把人放到位置 → 导演推进到点的节拍 → 同处一地的人做社交行动（效用打分 + 加权随机）→ 写记忆、旁观者记忆、事件；
- `onDayEnd`：反思（重要度累计过阈值时形成信念并微调关系）→ 涌现检测（热度过阈值则晋升新剧情弧）→ 衰减（关系向基线回落、心情回归）。

每一步都会在事件总线上广播（如 `action:performed`、`arc:started`、`beat:played`、`arc:ended`、`emergent:promoted`、`belief:formed`、`day:end`），插件可以订阅。

## 故事引擎的几层

- **角色卡**（`characters/*.yaml`）：特质、心情、标签、目标、说话风格（语气、口头禅、样例台词）、日程及其条件变体、初始关系。
- **关系图**：有向边，多维（affinity 好感、trust 信任、tension 紧张、familiarity 熟悉，可在 `config.yaml` 增减），带标签与备注。每维有每日变化上限、上下限、基线回落速度；越接近上下限，变化越小；可按标签设下限（如"家人"好感不低于 30）。
- **记忆流与反思**：每次行动给当事人和旁观者写记忆（重要度、情感值、标签）；记忆策略可替换（默认 `generative` 按近期性 × 重要度 × 相关性检索，另有 `recent`）。重要度累计过阈值触发反思，形成对某人的信念（同方向不重复）。
- **社交行动打分**：每个行动有 `requires` 条件和 `utility` 打分；结果分支也按效用加权，所以同一句话由不同性格的人说，结果倾向不同。
- **故事导演**：剧情弧（`arcs/`）和故事片（`storylets/`）是同一种结构。导演每天分别为两类各挑一个：对能选上角的候选打分（优先级 × 公平性（少上镜的人优先）× 新鲜度 × 张力缺口），满足护栏（如"恋爱只限成年人"、"恋爱不在家人之间"）才开启。
- **节拍契约与人格 Agent**：每个节拍写明"必须发生的事"（`mustHappen`）、参与者、地点、时段，以及可选的小选择（`choice`）。人格 Agent 在契约内即兴：选哪个选项、说什么台词；LLM 不可用或输出不合法（选项不在列表、说话人不在场）时用模板和效用打分代替。
- **涌现晋升**：每天统计各对角色最近几天的"热度"（戏剧性 ÷ 重复次数），过阈值且主导事件的标签命中某个涌现模板时，生成一条新剧情弧（每季上限、同一对冷却期），可选用 LLM 润色标题和节拍描述。

## 怎么扩展

### 1. 新建一个内容包（不改代码）

```
content/packs/my-pack/
  pack.yaml            # id、name、requires: [base]、可选 plugins: [./x.plugin.ts]
  config.yaml          # 可选，深合并进全局配置
  locations.yaml
  characters/*.yaml
  relationships.yaml   # 补丁边：给已有角色加关系，不必改他们的文件
  facts.yaml
  actions/*.yaml
  arcs/*.yaml
  storylets/*.yaml
  emergent/*.yaml
  festivals.yaml
```

运行：`pnpm sim -- --pack content/packs/my-pack`。参考 `content/packs/newcomer-emily`（新角色、新住处、补丁关系、覆盖一条事实、新恋爱剧情弧）。

- **覆盖**：同 id 的定义后加载者胜出，比如在你的包里写一个 `id: shane` 的角色就替换了基础包的谢恩。
- **删除**：写 `{ id: tease, disabled: true }` 即可从注册表移除。
- 写完先跑 `pnpm validate -- --pack ...`，引用错误、拼错的算子名都会带文件路径报出来。

### 2. 角色

```yaml
id: shane
name: 谢恩
tags: [adult, drinker]          # 行动和剧情弧选角都靠标签，新角色带上同样的标签就能参演
traits: { reliability: 45, pride: 65, sociability: 25, discretion: 50, worry: 30, warmth: 40 }
mood: 38
home: ranch
goals: [{ id: dry_out, name: 少喝点酒, tags: [recovery] }]
voice: { tone: 冷淡、短句, catchphrases: ["……别管我。"], samples: ["……谢了。"] }
schedule:
  default: { morning: ranch, afternoon: ranch, evening: saloon, night: ranch }
  variants:
    - when: { weekday: [周六] }
      slots: { afternoon: store }
relationships:
  marnie: { affinity: 75, trust: 60, tension: 5, labels: [家人], note: 嘴上嫌烦，心里依赖她 }
```

### 3. 社交行动

```yaml
actions:
  - id: persuade_sober
    requires: { all: [{ tag: { who: $target, has: drinker } }, { rel: { dim: affinity, gte: 35 } }] }
    utility: { base: 0.3, terms: [{ rel: affinity, w: 0.012 }, { trait: worry, w: 0.01 }] }
    cooldownSlots: 6
    outcomes:
      - id: listened
        weight: { base: 0.6, terms: [{ relBack: trust, w: 0.015 }] }
        text: ["{actor}按住了{target}的酒杯……"]
        importance: 5          # 决定是否进编年史、记忆分量
        valence: 0.4           # 情感倾向，影响反思
        tags: [warm]           # 涌现模板按标签匹配
        effects: [{ rel: { from: $target, to: $actor, trust: 3 } }]
```

### 4. 剧情弧与故事片

```yaml
id: dry_out
title: 戒酒的承诺
priority: 1.5
cooldownDays: 21
roles:                                   # 按声明顺序回溯选角，后面的角色可以引用前面的
  drinker: { cast: { tag: { who: $self, has: drinker } } }
  carer:   { cast: { rel: { from: $self, to: $drinker, dim: affinity, gte: 40 } } }
trigger: { mood: { who: $drinker, lte: 55 } }
vars: { resolve: 0 }
beats:
  - id: plea
    participants: [$carer, $drinker]
    location: $drinker                   # 角色当前位置 / home:$角色 / 地点 id
    slots: [evening]
    gapDays: [0, 1]                      # 距上一拍的天数范围
    when: ...                            # 可选：条件不满足就等（超时则剧情无疾而终）
    skipUnless: ...                      # 可选：条件不满足就跳过这一拍（做分支）
    mustHappen: "{carer}当面劝{drinker}把酒戒了"
    text: ["{carer}在{loc}拉了把椅子坐到{drinker}旁边……"]
    choice:
      chooser: $drinker
      options:
        - { id: promise, label: 答应试试看, utility: {...}, text: [...], effects: [{ arcVar: { key: resolve, add: 1 } }] }
endings:                                 # 从上到下第一个满足 when 的结局；最后一个可以不写 when 作兜底
  - { id: sober, when: { arcChose: { beat: plea, choice: promise } }, text: [...], effects: [...] }
```

故事片写在 `storylets/*.yaml` 的 `storylets:` 列表里，结构相同，一般只有一拍。

### 5. 涌现模板

`emergent/*.yaml` 里的 `patterns:`，每个有 `matchTags`（匹配主导事件的标签）和一个剧情弧骨架，角色 `a` 是事件发起者、`b` 是对象，`{incident}` 是触发事件原文。阈值、窗口、每季上限在 `config.yaml` 的 `emergent:` 下调整。

### 6. 代码插件

```ts
import type { Plugin } from "../../../src/index.ts";

const plugin: Plugin = {
  name: "weather",
  setup({ reg, bus, config, source }) {
    reg.conditions.registerUnique("weather", (arg, ctx) => ctx.sim.world.flags.weather === arg, source);
    reg.systems.registerUnique("weather", { id: "weather", order: 1, onDayStart(sim) { /* ... */ } }, source);
    bus.on("arc:ended", (e) => { /* ... */ });
  },
};
export default plugin;
```

插件能注册：

- 条件算子 `conditions`
- 效果算子 `effects`
- 记忆策略 `memoryStrategies`（在 `config.yaml` 里用 `memory.strategy` 选择）
- LLM provider `providers`
- 流水线系统 `systems`（用 `order` 决定插在哪）
- 编年史渲染器 `renderers`（用 `--format` 选择）

也可以用 `register` 覆盖内置项。插件的配置放在 `config.yaml` 的 `plugins.<名字>` 下。完整示例见 `content/packs/rainy-days/weather.plugin.ts`：它注册了天气条件、天气系统和避雨系统，同一个包里的数据用 `weather: rain` 写了一个只在雨天触发的故事片。

## DSL 参考

**谁**：`$actor` `$target`（行动里）、`$self`（选角时的候选人）、`$角色名`（剧情弧里），也可以直接写角色 id。

**条件**（单键对象，可嵌套）：

| 算子 | 例子 |
|---|---|
| 组合 | `all: [...]`、`any: [...]`、`not: {...}`、`chance: 0.3` |
| 关系 | `rel: { from: $a, to: $b, dim: affinity, gte: 40 }`（省略 from/to 默认 actor→target）、`label: { from, to, has: 家人 }` |
| 角色 | `trait: { who, name, gte }`、`mood: { who, lte }`、`tag: { who, has: [a, b] }`、`goal: { who, has: [目标 id 或目标标签] }` |
| 位置时间 | `at: { who, location?, locationTag? }`、`together: [$a, $b]`、`slot: [evening]`、`weekday: [周六]`、`season: spring`、`dayOfSeason: { gte }`、`day: { gte }`、`festival: true`（或节日 id 列表） |
| 世界 | `flag: { key, is? \| exists? \| gte? }` |
| 认知 | `knows: { who, fact }`、`hasNews: { from?, to? }`、`remembers: { who, tag?, about?, withinDays?, minImportance? }`、`believes: { who, about, gte \| lte }`（比较信念的情感值） |
| 剧情 | `arc: { active: id }` 或 `arc: { done: id, ending? }`、`arcVar: { key, gte }`、`arcChose: { beat, choice }` |

数值比较统一用 `gte` / `lte` / `gt` / `lt` / `eq`。

**效果**：`rel: { from, to, affinity: 5, tension: -3, mutual: true }`、`mood: { who, delta }`、`trait: { who, name, delta }`、`memory: { who, text, importance, valence, tags, about }`、`learn: { who, fact }`、`gossip: { from, to, fallback }`（文本里用 `{fact}`）、`flag: { key, set | add }`、`arcVar: { key, add | set }`、`tag: { who, add, remove }`、`label: { from, to, add | remove, mutual }`、`emit: { name, data }`（在总线上发 `custom` 事件）。

**效用打分**：`{ base, terms: [...] }`，每项乘以权重 `w` 累加，或用 `add` / `mul`：

- `rel: affinity`（actor→target，或 `to: $x`）、`relBack: trust`（反向）
- `trait: pride, center: 50`（减去中心值）、`mood: true`
- `goal: care, add: 0.5`、`when: {条件}, add: 0.8`
- 任意项都可以加 `who:` 指定是谁的属性

**模板文本**：`{actor}` `{target}` `{角色名}` `{loc}` `{角色名.phrase}`（随机口头禅），以及剧情弧变量 `{变量名}`。

## LLM（可选）

默认 `--provider template`，纯离线。要让人格 Agent 用模型即兴台词、让涌现剧情弧被润色：

```bash
# 任何 OpenAI 兼容接口（OpenAI、Azure 兼容网关、各类国内服务）
PELICAN_LLM_BASE_URL=https://api.openai.com/v1 PELICAN_LLM_API_KEY=sk-... PELICAN_LLM_MODEL=gpt-4o-mini \
  pnpm sim -- --provider openai,template

# 本地 Ollama（默认 http://localhost:11434/v1，模型 qwen2.5:7b）
PELICAN_OLLAMA_MODEL=qwen2.5:7b pnpm sim -- --provider ollama,template

# 示例插件：DeepSeek
DEEPSEEK_API_KEY=... pnpm sim -- --plugin plugins/deepseek-provider.ts --provider deepseek,template

# 不联网也能看效果：mock provider 会照契约返回固定台词
pnpm sim -- --provider mock
```

网关按顺序尝试 provider，失败、超时或预算用完就试下一个，最后回退模板。每日调用预算、超时、每拍最多台词数在 `config.yaml` 的 `llm:` 下设置。模型的输出会被校验：选项必须在契约给出的列表里，说话人必须在场，否则丢弃改用模板。编年史末尾会列出当次的 LLM 调用统计。

## 与 v1 的关系

v2 保留了 v1 的镇民设定、关系初值和说话风格，但重写了结构：

- v1 里散落在 TS 代码中的角色名分支、规则 switch、台词常量，全部变成了数据或通用算子；
- 角色不再是硬编码的联合类型，剧情不再绑定具体人名——剧情弧按标签和关系选角，新角色带上同样的标签就能参演。

以下 v1 内容**没有移植**：

- 守恒账本式的经济系统
- 可操作的农夫命令行（new / status / do / wait）
- 基于 `@cursor/sdk` 和 Vercel AI Gateway 的两套 LLM 后端，已由统一的 provider 接口替代

如需要，经济和玩家操作适合以插件形式（新系统 + 新效果算子）加回来。
