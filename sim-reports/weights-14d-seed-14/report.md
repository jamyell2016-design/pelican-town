# 引擎权重抽样决策 + Cursor SDK 台词/回顾

每日意图及其他带引擎权重的决策只做加权抽样，不调用 Jev。

# 真实模拟（14 天 × 8 个 NPC，模型 weights + grok-4.7）

- 种子 14；墙钟 1385.1 秒；金币守恒=true
- 调用 136 次（decide 0，reflect 112，speak 24）
- 状态：{"ok":136}；回退 0 次；夜间回顾改写记忆 112 次
- 调用总耗时 2378.6 秒，平均 17490 ms；SDK token 累计 18940733（含重复读入的上下文，不等于账单）
- 记忆目录：`/home/box/pelican-town/sim-reports/weights-14d-seed-14-memory`

## 事件计数
```
{
  "wander": 7,
  "persuade_refused": 8,
  "invite_declined": 10,
  "invite_accepted": 16,
  "invite_missed": 3,
  "lesson_taken": 3,
  "drink_together": 4,
  "persuade_accepted": 3,
  "meeting_arranged": 5,
  "promise_broken": 3,
  "rumor_started": 2,
  "secret_meeting": 2,
  "gossip": 6,
  "ranch_neglected": 6,
  "drinking_streak": 6,
  "art_bought": 4,
  "betrayed_reaction": 1,
  "shifts_cut": 1,
  "exhibit_attended": 5,
  "secret_witnessed": 1,
  "meeting_missed": 2,
  "shifts_resumed": 1,
  "sale_refused": 1,
  "observation": 3,
  "secret_promised": 1,
  "wage_unpaid": 2,
  "meeting_declined": 1,
  "goods_accepted": 2,
  "wage_paid_late": 1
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
- D2 皮埃尔：`court_the_mayor`（rule） — 规则权重抽样（找机会拉拢镇长，权重 0.50）
- D2 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 2.50）
- D2 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D2 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D2 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D2 莉亚：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D2 佩妮：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.97）
- D2 刘易斯：`keep_face`（rule） — 规则权重抽样（保住体面，少冒险，权重 1.42）
- D3 皮埃尔：`court_the_mayor`（rule） — 规则权重抽样（找机会拉拢镇长，权重 0.50）
- D3 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D3 格斯：`look_after_shane`（rule） — 规则权重抽样（看着谢恩，必要时劝/请他，权重 1.60）
- D3 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D3 莉亚：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.85）
- D3 佩妮：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.10）
- D3 刘易斯：`meet_marnie`（rule） — 规则权重抽样（想私下见玛妮，权重 1.75）
- D4 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D4 玛妮：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.85）
- D4 谢恩：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.05）
- D4 格斯：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.81）
- D4 克林特：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.88）
- D4 莉亚：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D4 佩妮：`keep_to_self`（rule） — 规则权重抽样（不想张罗，权重 1.00）
- D4 刘易斯：`patronize_arts`（rule） — 规则权重抽样（愿意买点艺术品，权重 0.60）
- D5 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D5 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 4.04）
- D5 谢恩：`drown_sorrows`（rule） — 规则权重抽样（心里堵，想借酒浇愁，权重 2.82）
- D5 格斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.50）
- D5 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D5 莉亚：`sell_carvings`（rule） — 规则权重抽样（把木雕卖出去，权重 1.40）
- D5 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D5 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D6 皮埃尔：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D6 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 4.52）
- D6 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D6 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D6 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D6 莉亚：`sell_carvings`（rule） — 规则权重抽样（把木雕卖出去，权重 1.40）
- D6 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D6 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D7 皮埃尔：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D7 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 5.04）
- D7 谢恩：`dry_out`（rule） — 规则权重抽样（试着少喝/今晚忍一忍，权重 1.85）
- D7 格斯：`look_after_shane`（rule） — 规则权重抽样（看着谢恩，必要时劝/请他，权重 2.80）
- D7 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D7 莉亚：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D7 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D7 刘易斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.35）
- D8 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D8 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 2.04）
- D8 谢恩：`drown_sorrows`（rule） — 规则权重抽样（心里堵，想借酒浇愁，权重 1.90）
- D8 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D8 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D8 莉亚：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.77）
- D8 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D8 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 玛妮：`meet_lewis`（rule） — 规则权重抽样（想私下见刘易斯，权重 0.42）
- D9 谢恩：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.05）
- D9 格斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.50）
- D9 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D9 莉亚：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D9 刘易斯：`meet_marnie`（rule） — 规则权重抽样（想私下见玛妮，权重 0.70）
- D10 皮埃尔：`mind_the_shop`（rule） — 规则权重抽样（守好店，权重 2.00）
- D10 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 3.06）
- D10 谢恩：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.05）
- D10 格斯：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.50）
- D10 克林特：`stay_in_forge`（rule） — 规则权重抽样（守在铁匠铺，权重 2.00）
- D10 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D10 佩妮：`keep_to_self`（rule） — 规则权重抽样（不想张罗，权重 1.00）
- D10 刘易斯：`keep_face`（rule） — 规则权重抽样（保住体面，少冒险，权重 0.78）
- D11 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 玛妮：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.91）
- D11 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 克林特：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 0.95）
- D11 莉亚：`show_her_work`（rule） — 规则权重抽样（想办法让人看到自己的作品，权重 0.90）
- D11 佩妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D11 刘易斯：`meet_marnie`（rule） — 规则权重抽样（想私下见玛妮，权重 1.30）
- D12 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D12 玛妮：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D12 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D12 格斯：`keep_bar_lively`（rule） — 规则权重抽样（把酒馆做热闹，权重 1.00）
- D12 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D12 莉亚：`sell_carvings`（rule） — 规则权重抽样（把木雕卖出去，权重 1.40）
- D12 佩妮：`find_students`（rule） — 规则权重抽样（找人来上课，权重 0.70）
- D12 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D13 皮埃尔：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D13 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 2.05）
- D13 谢恩：`drown_sorrows`（rule） — 规则权重抽样（心里堵，想借酒浇愁，权重 1.92）
- D13 格斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D13 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D13 莉亚：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.20）
- D13 佩妮：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.10）
- D13 刘易斯：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D14 皮埃尔：`keep_to_self`（rule） — 规则权重抽样（今天想一个人待着，权重 0.82）
- D14 玛妮：`watch_over_shane`（rule） — 规则权重抽样（多留意谢恩，必要时劝他，权重 2.55）
- D14 谢恩：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D14 格斯：`look_after_shane`（rule） — 规则权重抽样（看着谢恩，必要时劝/请他，权重 1.30）
- D14 克林特：`routine`（rule） — 规则权重抽样（照常过日子，权重 3.00）
- D14 莉亚：`show_her_work`（rule） — 规则权重抽样（想办法让人看到自己的作品，权重 0.90）
- D14 佩妮：`seek_company`（rule） — 规则权重抽样（今天想多找人说说话，权重 1.10）
- D14 刘易斯：`meet_marnie`（rule） — 规则权重抽样（想私下见玛妮，权重 2.20）

## 与规则版同一种子对照
| 事件 | SDK | 规则 | 差 |
|---|---:|---:|---:|
| art_bought | 4 | 4 | 0 |
| betrayed_reaction | 1 | 1 | 0 |
| drink_together | 4 | 2 | 2 |
| drinking_streak | 6 | 8 | -2 |
| exhibit_attended | 5 | 6 | -1 |
| goods_accepted | 2 | 2 | 0 |
| gossip | 6 | 12 | -6 |
| invite_accepted | 16 | 15 | 1 |
| invite_declined | 10 | 10 | 0 |
| invite_missed | 3 | 2 | 1 |
| lesson_taken | 3 | 3 | 0 |
| meeting_arranged | 5 | 4 | 1 |
| meeting_declined | 1 | 0 | 1 |
| meeting_missed | 2 | 1 | 1 |
| observation | 3 | 7 | -4 |
| persuade_accepted | 3 | 3 | 0 |
| persuade_refused | 8 | 8 | 0 |
| promise_broken | 3 | 3 | 0 |
| ranch_neglected | 6 | 7 | -1 |
| rumor_reached_subject | 0 | 2 | -2 |
| rumor_started | 2 | 3 | -1 |
| sale_refused | 1 | 1 | 0 |
| secret_meeting | 2 | 3 | -1 |
| secret_promised | 1 | 2 | -1 |
| secret_refused | 0 | 2 | -2 |
| secret_witnessed | 1 | 1 | 0 |
| shift_missed | 0 | 1 | -1 |
| shifts_cut | 1 | 2 | -1 |
| shifts_resumed | 1 | 1 | 0 |
| tab_refused | 0 | 1 | -1 |
| wage_paid_late | 1 | 0 | 1 |
| wage_unpaid | 2 | 0 | 2 |
| wander | 7 | 7 | 0 |
| witness_judged | 0 | 1 | -1 |

意图差异（同一天同一人）：
- D8 皮埃尔：规则 `mind_the_shop`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D8 玛妮：规则 `seek_company`，SDK `watch_over_shane`（规则权重抽样（多留意谢恩，必要时劝他，权重 2.04））
- D8 谢恩：规则 `avoid_marnie`，SDK `drown_sorrows`（规则权重抽样（心里堵，想借酒浇愁，权重 1.90））
- D8 格斯：规则 `keep_to_self`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D8 克林特：规则 `routine`，SDK `stay_in_forge`（规则权重抽样（守在铁匠铺，权重 2.00））
- D8 莉亚：规则 `routine`，SDK `keep_to_self`（规则权重抽样（今天想一个人待着，权重 0.77））
- D8 佩妮：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D8 刘易斯：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D9 皮埃尔：规则 `court_the_mayor`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D9 玛妮：规则 `routine`，SDK `meet_lewis`（规则权重抽样（想私下见刘易斯，权重 0.42））
- D9 谢恩：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.05））
- D9 格斯：规则 `keep_to_self`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.50））
- D9 克林特：规则 `come_out_of_the_forge`，SDK `stay_in_forge`（规则权重抽样（守在铁匠铺，权重 2.00））
- D9 佩妮：规则 `keep_to_self`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D9 刘易斯：规则 `seek_company`，SDK `meet_marnie`（规则权重抽样（想私下见玛妮，权重 0.70））
- D10 谢恩：规则 `drown_sorrows`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.05））
- D10 格斯：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.50））
- D10 克林特：规则 `routine`，SDK `stay_in_forge`（规则权重抽样（守在铁匠铺，权重 2.00））
- D10 刘易斯：规则 `keep_to_self`，SDK `keep_face`（规则权重抽样（保住体面，少冒险，权重 0.78））
- D11 皮埃尔：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D11 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（规则权重抽样（今天想一个人待着，权重 0.91））
- D11 谢恩：规则 `drown_sorrows`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D11 格斯：规则 `look_after_shane`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D11 克林特：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 0.95））
- D11 佩妮：规则 `keep_to_self`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D11 刘易斯：规则 `seek_company`，SDK `meet_marnie`（规则权重抽样（想私下见玛妮，权重 1.30））
- D12 皮埃尔：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D12 玛妮：规则 `meet_lewis`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D12 谢恩：规则 `dry_out`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D12 格斯：规则 `routine`，SDK `keep_bar_lively`（规则权重抽样（把酒馆做热闹，权重 1.00））
- D12 莉亚：规则 `routine`，SDK `sell_carvings`（规则权重抽样（把木雕卖出去，权重 1.40））
- D12 佩妮：规则 `routine`，SDK `find_students`（规则权重抽样（找人来上课，权重 0.70））
- D12 刘易斯：规则 `patronize_arts`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D13 皮埃尔：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D13 玛妮：规则 `routine`，SDK `watch_over_shane`（规则权重抽样（多留意谢恩，必要时劝他，权重 2.05））
- D13 谢恩：规则 `dry_out`，SDK `drown_sorrows`（规则权重抽样（心里堵，想借酒浇愁，权重 1.92））
- D13 格斯：规则 `seek_company`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D13 莉亚：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.20））
- D13 佩妮：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.10））
- D13 刘易斯：规则 `patronize_arts`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D14 皮埃尔：规则 `mind_the_shop`，SDK `keep_to_self`（规则权重抽样（今天想一个人待着，权重 0.82））
- D14 谢恩：规则 `avoid_marnie`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D14 格斯：规则 `routine`，SDK `look_after_shane`（规则权重抽样（看着谢恩，必要时劝/请他，权重 1.30））
- D14 克林特：规则 `keep_to_self`，SDK `routine`（规则权重抽样（照常过日子，权重 3.00））
- D14 莉亚：规则 `seek_company`，SDK `show_her_work`（规则权重抽样（想办法让人看到自己的作品，权重 0.90））
- D14 佩妮：规则 `routine`，SDK `seek_company`（规则权重抽样（今天想多找人说说话，权重 1.10））
- D14 刘易斯：规则 `routine`，SDK `meet_marnie`（规则权重抽样（想私下见玛妮，权重 2.20））
合计：相同 65，不同 47。引擎随机流与模型独立；差异应主要来自意图选择及因此改变的分支，而不是模型改写了违约/还款结果。

## 大事记（不含溜达）
- D1 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.31, roll=0.505) ……不接话也行。少喝一点，阿姨求你。
- D1 afternoon 〔invite_declined〕佩妮邀克林特来上一节课，克林特婉拒了。 (p=0.147, roll=0.325) 没关系的……你有空的时候再来也好。
- D1 afternoon 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.11) 太好了，皮埃尔，靠吧台坐，这杯我请。
- D1 evening 〔invite_missed〕皮埃尔答应了格斯的邀请，却没有出现。
- D1 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.322, roll=0.284) 来，克林特，老位子还空着，坐。
- D2 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.653, roll=0.364) 谢谢您，镇长。我会把课准备好的。
- D2 afternoon 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D2 evening 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.667, roll=0.579) 好，莉亚，靠窗坐，想喝什么说。
- D2 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D3 morning 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.339, roll=0.112) 你答应了，阿姨就松口气。今晚好好待着。
- D3 afternoon 〔meeting_arranged〕刘易斯递了话，约玛妮到牧场私下见一面，玛妮应了。 (p=0.643, roll=0.366)
- D3 evening 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.763, roll=0.678) 谢谢。这些我一直不敢给人看。
- D3 evening 〔invite_declined〕刘易斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.382, roll=0.427) 理解。活计要紧，改日有空再坐。
- D3 evening 〔promise_broken〕谢恩答应过玛妮今晚不喝，还是喝了。 ……喝了就喝了。别看着我。
- D3 evening 〔rumor_started〕格斯把看到的事说了出去：听说谢恩答应了玛妮今晚不喝，结果还是在酒馆买了酒。
- D3 evening 〔drink_together〕莉亚被格斯拉去酒馆坐了一会儿。
- D3 evening 〔secret_meeting〕刘易斯和玛妮在牧场私下见了一面。 总算见到你。这里的话，出了牧场就当没有。
- D3 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D3 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D4 morning 〔invite_missed〕刘易斯答应了莉亚的邀请，却没有出现。
- D4 morning 〔rumor_started〕莉亚开始念叨：听说莉亚请人看展，对方答应了却没去。
- D4 morning 〔invite_accepted〕佩妮邀莉亚来上一节课，莉亚答应了。 (p=0.645, roll=0.01) 谢谢你，莉亚。你来的话，我会安心一点。
- D4 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.57, roll=0.261)
- D4 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.293, roll=0.891) 又不吭声。那句答应，阿姨还记着。
- D4 afternoon 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.682, roll=0.017) 您还愿意来，我很高兴。谢谢镇长。
- D4 afternoon 〔lesson_taken〕莉亚付了课酬，在广场上了佩妮的一堂课。
- D4 evening 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D4 evening 〔betrayed_reaction〕玛妮听说谢恩违约，打算见到他当面谈一谈。
- D4 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D4 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D5 morning 〔shifts_cut〕玛妮这两天没给谢恩排班（看谢恩连着喝酒不放心）。
- D5 morning 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.768, roll=0.573) 你肯看，我就够了。我还是会紧张。
- D5 afternoon 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.122, roll=0.03) 你答应了，阿姨就再信一回。别让我白等。
- D5 afternoon 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D5 evening 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.545, roll=0.568) 好，佩妮，不勉强。哪天想坐再来。
- D5 evening 〔promise_broken〕谢恩答应过玛妮今晚不喝，还是喝了。 又没做到。别盯着我。
- D5 evening 〔secret_witnessed〕格斯看在眼里，没有声张。
- D5 night 〔drinking_streak〕谢恩已经连着5天去喝酒了。
- D6 morning 〔meeting_arranged〕刘易斯递了话，约玛妮到农场私下见一面，玛妮应了。 (p=0.665, roll=0.08)
- D6 afternoon 〔meeting_missed〕原定的私下见面没有成行。
- D6 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.181, roll=0.248) 班都给你歇了，劝你少喝，你还是不说话。
- D6 afternoon 〔invite_declined〕格斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.456, roll=0.597) 行，克林特，老位子还在，不勉强。
- D6 evening 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.785, roll=0.298) 谢谢。我等你来。上次……你没出现。
- D6 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.03, roll=0.938) 行，谢恩，不接话我就不说了。
- D6 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.385, roll=0.181)
- D6 night 〔drinking_streak〕谢恩已经连着6天去喝酒了。
- D7 morning 〔shifts_resumed〕玛妮恢复了谢恩的排班。
- D7 morning 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.774, roll=0.241) 谢谢。上次你来了，这次我还是会紧张。
- D7 morning 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D7 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.219, roll=0.501) 又是不接话。我不跟你吵，可也放不下。
- D7 afternoon 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D7 evening 〔invite_declined〕刘易斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.381, roll=0.504)
- D7 evening 〔sale_refused〕谢恩想买啤酒，格斯摇头没卖。 (p=0.3, roll=0.262)
- D7 evening 〔observation〕你在酒馆看见格斯和谢恩：货物被推了回来，气氛突然顿了一下。
- D7 evening 〔observation〕你在酒馆看见格斯和谢恩：货物被推了回来，气氛突然顿了一下。
- D7 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 3 枚鸡蛋。
- D8 afternoon 〔meeting_arranged〕刘易斯递了话，约玛妮到农场私下见一面，玛妮应了。 (p=0.653, roll=0.052)
- D8 evening 〔invite_declined〕格斯邀莉亚去酒馆坐坐，莉亚婉拒了。 (p=0.587, roll=0.742)
- D8 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.404, roll=0.105)
- D8 evening 〔secret_meeting〕刘易斯和玛妮在农场私下见了一面。
- D9 morning 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.795, roll=0.267)
- D9 afternoon 〔observation〕谢恩过来，拜托你别把刚才看到的事、或对方提到的那件事说出去。
- D9 afternoon 〔secret_promised〕谢恩拜托刘易斯别把刚才看到的、或自己提到的那件事说出去，刘易斯答应了。 (p=0.436, roll=0.332)
- D9 afternoon 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.542, roll=0.961)
- D9 afternoon 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D9 evening 〔invite_declined〕谢恩邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.353, roll=0.867)
- D10 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.292, roll=0.955)
- D10 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.139, roll=0.221)
- D10 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D10 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D11 morning 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。 (p=0.232, roll=0.155)
- D11 morning 〔wage_unpaid〕牧场金库不够，玛妮没能把这班的工钱发给谢恩。
- D11 afternoon 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.778, roll=0.668)
- D11 afternoon 〔meeting_declined〕刘易斯想约玛妮私下见面，玛妮这回没答应。 (p=0.666, roll=0.933)
- D11 evening 〔promise_broken〕谢恩答应过玛妮今晚不喝，还是喝了。
- D11 evening 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D11 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D11 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D12 morning 〔invite_declined〕佩妮邀刘易斯来上一节课，刘易斯婉拒了。 (p=0.699, roll=0.836)
- D12 morning 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.454, roll=0.063)
- D12 morning 〔wage_unpaid〕牧场金库不够，玛妮没能把这班的工钱发给谢恩。
- D12 afternoon 〔goods_accepted〕玛妮把6个蛋卖给了皮埃尔，换回 240 金。 (p=0.94, roll=0.552)
- D12 afternoon 〔goods_accepted〕莉亚把1个木雕卖给了皮埃尔，换回 100 金。 (p=0.933, roll=0.027)
- D12 evening 〔invite_missed〕克林特答应了格斯的邀请，却没有出现。
- D12 evening 〔invite_declined〕谢恩邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.352, roll=0.394)
- D12 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.423, roll=0.263)
- D12 evening 〔wage_paid_late〕玛妮把拖欠的工钱补给了谢恩。
- D12 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D13 afternoon 〔meeting_arranged〕玛妮递了话，约刘易斯到杂货店私下见一面，刘易斯应了。 (p=0.681, roll=0.219)
- D13 afternoon 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.572)
- D13 evening 〔meeting_missed〕原定的私下见面没有成行。
- D13 evening 〔invite_accepted〕刘易斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.38, roll=0.107)
- D13 evening 〔drink_together〕皮埃尔被格斯拉去酒馆坐了一会儿。
- D14 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.265, roll=0.716)
- D14 afternoon 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.799, roll=0.51)
- D14 afternoon 〔meeting_arranged〕刘易斯递了话，约玛妮到杂货店私下见一面，玛妮应了。 (p=0.655, roll=0.456)
- D14 evening 〔drink_together〕克林特被刘易斯拉去酒馆坐了一会儿。

## 记忆文档体积
- 皮埃尔：memories.md 2964B，profile.md 564B，relationships.md 1356B
- 玛妮：memories.md 4778B，profile.md 589B，relationships.md 1408B
- 谢恩：memories.md 5096B，profile.md 487B，relationships.md 1183B
- 格斯：memories.md 2136B，profile.md 513B，relationships.md 1486B
- 克林特：memories.md 3162B，profile.md 555B，relationships.md 1044B
- 莉亚：memories.md 4828B，profile.md 499B，relationships.md 1218B
- 佩妮：memories.md 3355B，profile.md 522B，relationships.md 641B
- 刘易斯：memories.md 6516B，profile.md 585B，relationships.md 1564B
