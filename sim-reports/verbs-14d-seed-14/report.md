# 引擎权重抽样决策 + Cursor SDK 台词/回顾

每日意图及其他带引擎权重的决策只做加权抽样，不调用 Jev。

# 真实模拟（14 天 × 8 个 NPC，模型 weights + grok-4.7）

- 种子 14；墙钟 1377.0 秒；金币守恒=true
- 调用 160 次（decide 0，reflect 112，speak 48）
- 状态：{"ok":160}；回退 0 次；夜间回顾改写记忆 112 次
- 调用总耗时 2378.7 秒，平均 14867 ms；SDK token 累计 21874385（含重复读入的上下文，不等于账单）
- 记忆目录：`/home/box/pelican-town/sim-reports/verbs-14d-seed-14-memory`

## 事件计数
```
{
  "invite_accepted": 21,
  "wander": 12,
  "lesson_taken": 4,
  "meeting_declined": 2,
  "drink_together": 11,
  "persuade_accepted": 6,
  "help_accepted": 7,
  "exhibit_attended": 5,
  "promise_broken": 3,
  "rumor_started": 1,
  "art_bought": 3,
  "invite_declined": 8,
  "gossip": 7,
  "came_clean": 5,
  "ranch_neglected": 7,
  "drinking_streak": 5,
  "goods_accepted": 2,
  "betrayed_reaction": 1,
  "covered_for": 8,
  "persuade_refused": 3,
  "reconciled": 1,
  "covered": 1,
  "denied_accepted": 8,
  "denied_rejected": 2,
  "promise_kept": 2,
  "sell_refused": 1,
  "meeting_arranged": 3,
  "meeting_missed": 1,
  "confronted": 1,
  "help_refused": 2,
  "secret_meeting": 2,
  "invite_missed": 1,
  "sale_refused": 1,
  "observation": 2,
  "treat_given": 1,
  "cover_failed": 1,
  "secret_witnessed": 1
}
```

## 每日意图
- D1 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D1 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D1 谢恩：`drown_sorrows`（rule） — 规则权重抽样（心里堵，想借酒浇愁，权重 1.42）
- D1 格斯：`keep_bar_lively`（rule） — 规则权重抽样（把酒馆做热闹，权重 1.00）
- D1 克林特：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.90）
- D1 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D1 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 1.70）
- D1 刘易斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.35）
- D2 皮埃尔：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.82）
- D2 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D2 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D2 格斯：`keep_bar_lively`（rule） — 规则权重抽样（把酒馆做热闹，权重 1.00）
- D2 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D2 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D2 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D2 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 玛妮：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.89）
- D3 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D3 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D3 刘易斯：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.94）
- D4 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D4 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 3.50）
- D4 谢恩：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 1.08）
- D4 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D4 克林特：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 0.95）
- D4 莉亚：`sell_carvings`（rule） — 规则权重抽样（把木雕卖出去，权重 1.40）
- D4 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D4 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D5 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D5 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 4.04）
- D5 谢恩：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.05）
- D5 格斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.50）
- D5 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D5 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D5 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D5 刘易斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.35）
- D6 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D6 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 4.57）
- D6 谢恩：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 1.19）
- D6 格斯：`look_after_shane`（rule） — 规则权重抽样（看着谢恩，必要时劝/请他，权重 2.50）
- D6 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D6 莉亚：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D6 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D6 刘易斯：`keep_face`（rule） — 规则权重抽样（保住体面，少冒险，权重 1.10）
- D7 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D7 玛妮：`meet_lewis`（rule） — 规则权重抽样（想私下见刘易斯，权重 1.32）
- D7 谢恩：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 1.17）
- D7 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D7 克林特：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 0.95）
- D7 莉亚：`sell_carvings`（rule） — 规则权重抽样（把木雕卖出去，权重 1.40）
- D7 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D7 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D8 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D8 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 2.51）
- D8 谢恩：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 1.11）
- D8 格斯：`look_after_shane`（rule） — 规则权重抽样（看着谢恩，必要时劝/请他，权重 1.30）
- D8 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D8 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D8 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D8 刘易斯：`meet_marnie`（rule） — 规则权重抽样（想私下见玛妮，权重 2.90）
- D9 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 谢恩：`dry_out`（rule） — 规则权重抽样（试着少喝/今晚忍一忍，权重 1.89）
- D9 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 莉亚：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.82）
- D9 佩妮：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.92）
- D9 刘易斯：`keep_face`（rule） — 规则权重抽样（保住体面，少冒险，权重 0.86）
- D10 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D10 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D10 谢恩：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 1.12）
- D10 格斯：`look_after_shane`（rule） — 规则权重抽样（看着谢恩，必要时劝/请他，权重 1.90）
- D10 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D10 莉亚：`show_her_work`（rule） — 规则权重抽样（想办法让人看到自己的作品，权重 0.90）
- D10 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D10 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D11 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 格斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.50）
- D11 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D11 莉亚：`sell_carvings`（rule） — 规则权重抽样（把木雕卖出去，权重 1.40）
- D11 佩妮：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.10）
- D11 刘易斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.35）
- D12 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D12 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 1.99）
- D12 谢恩：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 1.15）
- D12 格斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.50）
- D12 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D12 莉亚：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D12 佩妮：`keep_to_self`（rule） — 规则权重抽样（不想张罗，权重 1.00）
- D12 刘易斯：`keep_face`（rule） — 规则权重抽样（保住体面，少冒险，权重 0.62）
- D13 皮埃尔：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.85）
- D13 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D13 谢恩：`dry_out`（rule） — 规则权重抽样（试着少喝/今晚忍一忍，权重 1.98）
- D13 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D13 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D13 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D13 佩妮：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.91）
- D13 刘易斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.35）
- D14 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D14 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 2.41）
- D14 谢恩：`drown_sorrows`（rule） — 规则权重抽样（心里堵，想借酒浇愁，权重 1.84）
- D14 格斯：`keep_bar_lively`（rule） — 规则权重抽样（把酒馆做热闹，权重 1.00）
- D14 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D14 莉亚：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.83）
- D14 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D14 刘易斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.35）

## 与规则版同一种子对照
| 事件 | SDK | 规则 | 差 |
|---|---:|---:|---:|
| apology_accepted | 0 | 1 | -1 |
| art_bought | 3 | 4 | -1 |
| betrayed_reaction | 1 | 1 | 0 |
| came_clean | 5 | 6 | -1 |
| come_clean_refused | 0 | 1 | -1 |
| confronted | 1 | 1 | 0 |
| cover_failed | 1 | 0 | 1 |
| covered | 1 | 1 | 0 |
| covered_for | 8 | 8 | 0 |
| denied_accepted | 8 | 10 | -2 |
| denied_rejected | 2 | 1 | 1 |
| drink_together | 11 | 6 | 5 |
| drinking_streak | 5 | 7 | -2 |
| exhibit_attended | 5 | 7 | -2 |
| goods_accepted | 2 | 2 | 0 |
| gossip | 7 | 6 | 1 |
| help_accepted | 7 | 8 | -1 |
| help_refused | 2 | 1 | 1 |
| invite_accepted | 21 | 18 | 3 |
| invite_declined | 8 | 8 | 0 |
| invite_missed | 1 | 1 | 0 |
| lesson_taken | 4 | 3 | 1 |
| meeting_arranged | 3 | 2 | 1 |
| meeting_declined | 2 | 3 | -1 |
| meeting_missed | 1 | 1 | 0 |
| observation | 2 | 2 | 0 |
| persuade_accepted | 6 | 4 | 2 |
| persuade_refused | 3 | 4 | -1 |
| promise_broken | 3 | 2 | 1 |
| promise_kept | 2 | 1 | 1 |
| ranch_neglected | 7 | 7 | 0 |
| reconciled | 1 | 1 | 0 |
| rumor_started | 1 | 1 | 0 |
| sale_refused | 1 | 1 | 0 |
| secret_meeting | 2 | 1 | 1 |
| secret_witnessed | 1 | 0 | 1 |
| sell_refused | 1 | 1 | 0 |
| shifts_cut | 0 | 1 | -1 |
| shifts_resumed | 0 | 1 | -1 |
| treat_given | 1 | 0 | 1 |
| wander | 12 | 8 | 4 |

意图差异（同一天同一人）：
- D11 玛妮：规则 `keep_to_self`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D11 谢恩：规则 `dry_out`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D11 格斯：规则 `look_after_shane`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.50））
- D11 克林特：规则 `routine`，SDK `stay_in_forge`（规则权重抽样（守在铁匠铺，权重 2.00））
- D11 莉亚：规则 `routine`，SDK `sell_carvings`（规则权重抽样（把木雕卖出去，权重 1.40））
- D11 佩妮：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.10））
- D11 刘易斯：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.35））
- D12 皮埃尔：规则 `mind_the_shop`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D12 谢恩：规则 `dry_out`，SDK `keep_to_self`（规则权重抽样（今天想一个人待着，权重 1.15））
- D12 格斯：规则 `look_after_shane`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.50））
- D12 克林特：规则 `routine`，SDK `stay_in_forge`（规则权重抽样（守在铁匠铺，权重 2.00））
- D12 莉亚：规则 `sell_carvings`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D12 刘易斯：规则 `routine`，SDK `keep_face`（规则权重抽样（保住体面，少冒险，权重 0.62））
- D13 玛妮：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D13 谢恩：规则 `drown_sorrows`，SDK `dry_out`（规则权重抽样（试着少喝/今晚忍一忍，权重 1.98））
- D13 格斯：规则 `look_after_shane`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D13 克林特：规则 `keep_to_self`，SDK `stay_in_forge`（规则权重抽样（守在铁匠铺，权重 2.00））
- D13 莉亚：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.20））
- D13 佩妮：规则 `find_students`，SDK `keep_to_self`（规则权重抽样（今天想一个人待着，权重 0.91））
- D14 玛妮：规则 `seek_company`，SDK `watch_over_shane`（规则权重抽样（多留意谢恩，必要时劝他，权重 2.41））
- D14 谢恩：规则 `dry_out`，SDK `drown_sorrows`（规则权重抽样（心里堵，想借酒浇愁，权重 1.84））
- D14 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（规则权重抽样（把酒馆做热闹，权重 1.00））
- D14 克林特：规则 `keep_to_self`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D14 莉亚：规则 `sell_carvings`，SDK `keep_to_self`（规则权重抽样（今天想一个人待着，权重 0.83））
- D14 刘易斯：规则 `keep_to_self`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.35））
合计：相同 87，不同 25。引擎随机流与模型独立；差异应主要来自意图选择及因此改变的分支，而不是模型改写了违约/还款结果。

## 大事记（不含溜达）
- D1 morning 〔invite_accepted〕佩妮邀莉亚来上一节课，莉亚答应了。 (p=0.745, roll=0.148) 谢谢你，莉亚。我会认真准备这节课。
- D1 morning 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.479) 太好了，坐吧，这杯我请你。
- D1 afternoon 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.753, roll=0.11) 谢谢您，镇长。我会认真准备这节课。
- D1 afternoon 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.322, roll=0.13) 克林特，来坐，今晚这杯算我的。
- D1 afternoon 〔lesson_taken〕莉亚付了课酬，在广场上了佩妮的一堂课。
- D1 evening 〔meeting_declined〕刘易斯想约玛妮私下见面，玛妮这回没答应。 (p=0.64, roll=0.807)
- D1 evening 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.543, roll=0.218) 佩妮，坐吧，我去给你倒杯热茶。
- D1 evening 〔drink_together〕皮埃尔被格斯拉去酒馆坐了一会儿。
- D1 evening 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D1 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D2 morning 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.761, roll=0.364) 那就说定了。我很少展示，您来我很在意。
- D2 afternoon 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.399, roll=0.259) 格斯，他答应今晚不喝了，你帮我留意着。
- D2 afternoon 〔help_accepted〕谢恩向玛妮求了个帮忙，玛妮应了，对方心里松一点。 (p=0.88, roll=0.749) 哼。知道了，别念叨。
- D2 afternoon 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D2 evening 〔meeting_declined〕刘易斯想约玛妮私下见面，玛妮这回没答应。 (p=0.644, roll=0.873)
- D2 evening 〔promise_broken〕谢恩答应过玛妮今晚不喝，还是喝了。 哼。喝都喝了，别站那儿。
- D2 evening 〔rumor_started〕格斯把看到的事说了出去：听说谢恩答应了玛妮今晚不喝，结果还是在酒馆买了酒。
- D2 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。
- D3 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.382, roll=0.259)
- D3 afternoon 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.768, roll=0.366) 嗯，谢谢。你来的话，我没那么怕。
- D3 afternoon 〔invite_declined〕格斯邀皮埃尔去酒馆坐坐，皮埃尔婉拒了。 (p=0.668, roll=0.737) 皮埃尔，没事，忙完再来坐。
- D3 evening 〔came_clean〕谢恩向格斯把话摊开，说最近有些事不想再藏着，也没把详情说成定论。格斯听着，答应不张扬。 (p=0.85, roll=0.328) ……行。听到就行，别往外说。
- D3 evening 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.772, roll=0.678) 莉亚，来坐，今天想喝点什么？
- D3 evening 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D3 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D3 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D4 morning 〔came_clean〕玛妮向谢恩把话摊开，说最近有些事不想再藏着，也没把详情说成定论。谢恩听着，答应不张扬。 (p=0.85, roll=0.75) 谢恩，有些事我不想再藏着，你知道就行，别外传。
- D4 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.405, roll=0.09)
- D4 afternoon 〔invite_declined〕格斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.557, roll=0.869) 克林特，没事，忙完再来坐。
- D4 afternoon 〔goods_accepted〕玛妮把8个蛋卖给了皮埃尔，换回 320 金。 (p=0.94, roll=0.173)
- D4 afternoon 〔betrayed_reaction〕玛妮听说谢恩违约，打算见到他当面谈一谈。
- D4 evening 〔covered_for〕玛妮跟皮埃尔把关于谢恩的话往轻处说，替对方圆了过去。 (p=0.711, roll=0.249) 皮埃尔，谢恩挺好的，就是这两天累。
- D4 evening 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.812, roll=0.017) 又说定了。您来看，我比上次踏实一点。
- D4 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.172, roll=0.215) 谢恩，不接话也行。话我放到这儿。
- D4 evening 〔drink_together〕莉亚被格斯拉去酒馆坐了一会儿。
- D4 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D4 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D5 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.291, roll=0.672) 谢恩，少喝点，我看着心里慌。
- D5 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.777, roll=0.422) 镇长您肯再来，我会认真备好这一课。
- D5 morning 〔reconciled〕谢恩想跟玛妮把过节翻过去，玛妮答应和解。 (p=0.85, roll=0.811) ……行。翻篇。别再提了。
- D5 morning 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D5 afternoon 〔covered〕玛妮说愿意帮谢恩把外面那些话按下，谢恩领了这份情。 (p=0.9, roll=0.097) 谢恩，外面的闲话我帮你压着。
- D5 afternoon 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.556, roll=0.479) 佩妮，来坐，热茶我给你备着。
- D5 afternoon 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D5 evening 〔covered_for〕谢恩跟格斯把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.802, roll=0.568) ……没那么回事。到此为止。
- D5 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。
- D5 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D5 night 〔drinking_streak〕谢恩已经连着5天去喝酒了。
- D6 morning 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。 (p=0.293, roll=0.026) 谢恩，今晚别去喝，你答应了我就安心。
- D6 morning 〔invite_declined〕佩妮邀莉亚来上一节课，莉亚婉拒了。 (p=0.698, roll=0.977) ……好的，莉亚。我不勉强你。
- D6 morning 〔denied_accepted〕谢恩向玛妮否认了刚才传到耳朵里的话，说不是那么回事。玛妮先信了这一回。 (p=0.8, roll=0.547) ……都说了不是。别问了。
- D6 afternoon 〔denied_accepted〕玛妮向谢恩否认了刚才传到耳朵里的话，说不是那么回事。谢恩先信了这一回。 (p=0.8, roll=0.248) 谢恩，刚才那些话不是那么回事。
- D6 evening 〔covered_for〕刘易斯跟莉亚把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.798, roll=0.298) 闲话而已，莉亚，咱们不必张扬。
- D6 evening 〔denied_rejected〕谢恩向格斯否认刚才那些话，格斯心里还是存疑。 (p=0.746, roll=0.868) ……不信拉倒。别盯着我。
- D6 evening 〔invite_declined〕格斯邀皮埃尔去酒馆坐坐，皮埃尔婉拒了。 (p=0.666, roll=0.938) 皮埃尔，你忙。想坐的时候再来。
- D6 evening 〔promise_kept〕谢恩答应了玛妮今晚不喝，真的忍住没买。 (p=0.268, roll=0.013) 哼。忍住了。别看着我。
- D6 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.385, roll=0.181)
- D6 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D7 morning 〔covered_for〕刘易斯跟佩妮把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.839, roll=0.378) 佩妮，都是闲话，不必往外传。
- D7 morning 〔help_accepted〕谢恩向玛妮求了个帮忙，玛妮应了，对方心里松一点。 (p=0.88, roll=0.068) ……行。你应了就别问了。
- D7 afternoon 〔denied_accepted〕玛妮向皮埃尔否认了刚才传到耳朵里的话，说不是那么回事。皮埃尔先信了这一回。 (p=0.57, roll=0.514) 皮埃尔，刚才那些话不是那么回事。
- D7 afternoon 〔help_accepted〕刘易斯向莉亚求了个帮忙，莉亚应了，对方心里松一点。 (p=0.773, roll=0.128) 那就拜托你了，这份情我记着。
- D7 afternoon 〔sell_refused〕玛妮带着蛋去杂货店，皮埃尔库房放不下了，没收。 (p=0.942, roll=0) 皮埃尔，放不下就罢，这些蛋我拿回去。
- D7 evening 〔meeting_arranged〕玛妮递了话，约刘易斯到杂货店私下见一面，刘易斯应了。 (p=0.674, roll=0.273)
- D8 morning 〔meeting_missed〕原定的私下见面没有成行。
- D8 morning 〔invite_declined〕莉亚邀佩妮看她的作品展示，佩妮婉拒了。 (p=0.762, roll=0.869) 没关系。你不想看，我不勉强。
- D8 morning 〔denied_accepted〕谢恩向玛妮否认了刚才传到耳朵里的话，说不是那么回事。玛妮先信了这一回。 (p=0.8, roll=0.211) 哼。不是那么回事。别盯着。
- D8 afternoon 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.489, roll=0.432) 格斯，谢恩答应今晚不喝，你帮我留意着。
- D8 evening 〔meeting_arranged〕玛妮递了话，约刘易斯到农场私下见一面，刘易斯应了。 (p=0.672, roll=0.489)
- D8 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.455, roll=0.151) 克林特，坐吧，老位子还热着。
- D8 evening 〔promise_broken〕谢恩答应过玛妮今晚不喝，还是喝了。 ……喝了就是喝了。别念叨。
- D8 evening 〔confronted〕格斯当面说了谢恩违约的事。
- D9 morning 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.834, roll=0.562) 又说定了。您肯来，我心里轻一点。
- D9 morning 〔invite_declined〕佩妮邀莉亚来上一节课，莉亚婉拒了。 (p=0.567, roll=0.871) ……好吧。那我就不耽误你了，莉亚。
- D9 morning 〔help_refused〕刘易斯向佩妮求了个帮忙，佩妮这回帮不上。 (p=0.684, roll=0.955) 佩妮，这回就算了，别放在心上。
- D9 morning 〔secret_meeting〕刘易斯和玛妮在农场私下见了一面。 你来了。农场上没外人，我们小声说。
- D9 afternoon 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D9 evening 〔covered_for〕刘易斯跟佩妮把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.833, roll=0.613) 佩妮，这点闲话，笑笑就过去了。
- D9 evening 〔denied_accepted〕谢恩向格斯否认了刚才传到耳朵里的话，说不是那么回事。格斯先信了这一回。 (p=0.718, roll=0.221) ……行。信了就别外传。
- D9 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D9 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D9 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D10 morning 〔came_clean〕玛妮向谢恩把话摊开，说最近有些事不想再藏着，也没把详情说成定论。谢恩听着，答应不张扬。 (p=0.85, roll=0.369)
- D10 morning 〔help_accepted〕刘易斯向莉亚求了个帮忙，莉亚应了，对方心里松一点。 (p=0.799, roll=0.218)
- D10 morning 〔denied_accepted〕谢恩向玛妮否认了刚才传到耳朵里的话，说不是那么回事。玛妮先信了这一回。 (p=0.8, roll=0.729)
- D10 afternoon 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.708, roll=0.348)
- D10 afternoon 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.565, roll=0.676)
- D10 evening 〔covered_for〕谢恩跟格斯把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.78, roll=0.041)
- D10 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.154, roll=0.408)
- D10 evening 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D10 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D10 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D11 morning 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.353, roll=0.063)
- D11 afternoon 〔came_clean〕谢恩向玛妮把话摊开，说最近有些事不想再藏着，也没把详情说成定论。玛妮听着，答应不张扬。 (p=0.85, roll=0.404)
- D11 afternoon 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.701, roll=0.629)
- D11 afternoon 〔goods_accepted〕莉亚把1个木雕卖给了皮埃尔，换回 100 金。 (p=0.933, roll=0.285)
- D11 evening 〔invite_missed〕莉亚答应了格斯的邀请，却没有出现。
- D11 evening 〔invite_declined〕莉亚邀皮埃尔看她的作品展示，皮埃尔婉拒了。 (p=0.706, roll=0.709)
- D11 evening 〔help_accepted〕刘易斯向佩妮求了个帮忙，佩妮应了，对方心里松一点。 (p=0.774, roll=0.263)
- D11 evening 〔denied_rejected〕谢恩向格斯否认刚才那些话，格斯心里还是存疑。 (p=0.727, roll=0.79)
- D11 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.469, roll=0.17)
- D11 evening 〔sale_refused〕谢恩想买啤酒，格斯摇头没卖。 (p=0.45, roll=0.094)
- D11 evening 〔observation〕你在酒馆看见格斯和谢恩：货物被推了回来，气氛突然顿了一下。
- D11 evening 〔observation〕你在酒馆看见格斯和谢恩：货物被推了回来，气氛突然顿了一下。
- D11 evening 〔treat_given〕格斯不肯卖酒，却推了一碗汤给谢恩。 (p=0.569, roll=undefined)
- D11 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D12 morning 〔covered_for〕刘易斯跟佩妮把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.85, roll=0.416)
- D12 afternoon 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.524, roll=0.25)
- D12 afternoon 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.445, roll=0.107)
- D12 evening 〔help_accepted〕刘易斯向莉亚求了个帮忙，莉亚应了，对方心里松一点。 (p=0.791, roll=0.488)
- D12 evening 〔cover_failed〕谢恩想跟格斯把关于玛妮的话圆过去，对方不太吃这套。 (p=0.799, roll=0.993)
- D12 evening 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.664, roll=0.178)
- D12 evening 〔promise_kept〕谢恩答应了玛妮今晚不喝，真的忍住没买。 (p=0.47, roll=0.113)
- D12 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D12 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。
- D13 morning 〔denied_accepted〕玛妮向谢恩否认了刚才传到耳朵里的话，说不是那么回事。谢恩先信了这一回。 (p=0.8, roll=0.654)
- D13 morning 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.631, roll=0.345)
- D13 morning 〔covered_for〕刘易斯跟莉亚把关于玛妮的话往轻处说，替对方圆了过去。 (p=0.85, roll=0.561)
- D13 afternoon 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.633, roll=0.278)
- D13 afternoon 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D13 evening 〔meeting_arranged〕刘易斯递了话，约玛妮到农场私下见一面，玛妮应了。 (p=0.752, roll=0.103)
- D13 evening 〔promise_broken〕谢恩答应过玛妮今晚不喝，还是喝了。
- D13 evening 〔secret_witnessed〕格斯看在眼里，没有声张。
- D13 evening 〔drink_together〕皮埃尔被格斯拉去酒馆坐了一会儿。
- D14 morning 〔came_clean〕玛妮向谢恩把话摊开，说最近有些事不想再藏着，也没把详情说成定论。谢恩听着，答应不张扬。 (p=0.85, roll=0.598)
- D14 morning 〔help_refused〕刘易斯向佩妮求了个帮忙，佩妮这回帮不上。 (p=0.775, roll=0.828)
- D14 morning 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.482, roll=0.094)
- D14 morning 〔secret_meeting〕刘易斯和玛妮在农场私下见了一面。
- D14 afternoon 〔denied_accepted〕玛妮向刘易斯否认了刚才传到耳朵里的话，说不是那么回事。刘易斯先信了这一回。 (p=0.8, roll=0.235)
- D14 afternoon 〔help_accepted〕刘易斯向玛妮求了个帮忙，玛妮应了，对方心里松一点。 (p=0.88, roll=0.192)
- D14 afternoon 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.579, roll=0.331)
- D14 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D14 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。

## 记忆文档体积
- 皮埃尔：memories.md 4332B，profile.md 531B，relationships.md 1356B
- 玛妮：memories.md 5646B，profile.md 604B，relationships.md 1409B
- 谢恩：memories.md 5273B，profile.md 508B，relationships.md 1184B
- 格斯：memories.md 4194B，profile.md 561B，relationships.md 1486B
- 克林特：memories.md 3033B，profile.md 531B，relationships.md 1044B
- 莉亚：memories.md 2606B，profile.md 493B，relationships.md 1218B
- 佩妮：memories.md 2981B，profile.md 516B，relationships.md 641B
- 刘易斯：memories.md 6046B，profile.md 567B，relationships.md 1564B
