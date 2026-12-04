# Jev 决策 + Cursor SDK 台词/回顾

决策模型 typesafe-ai/jev（只用概率采样，不用 argmax）。失败回退 RuleMind。

# 真实模拟（14 天 × 8 个 NPC，模型 jev + grok-4.7）

- 种子 14；墙钟 1268.1 秒；金币守恒=true
- Jev 决策调用 159 次；状态 {"ok":159}；回退 0 次；耗时 159.6 秒
- 台词/回顾（Cursor SDK 或规则）：调用 128 次（reflect 112，speak 16）；状态 {"ok":128}；改写记忆 112 次
- 记忆目录：`/home/box/pelican-town/sim-reports/jev-14d-seed-14-memory`

## 事件计数
```
{
  "wander": 10,
  "persuade_refused": 8,
  "invite_declined": 9,
  "invite_accepted": 21,
  "invite_missed": 3,
  "lesson_taken": 4,
  "drink_together": 7,
  "rumor_started": 1,
  "meeting_arranged": 3,
  "goods_accepted": 2,
  "secret_meeting": 3,
  "ranch_neglected": 3,
  "sell_refused": 3,
  "art_bought": 3,
  "exhibit_attended": 3,
  "drinking_streak": 4,
  "shifts_cut": 2,
  "observation": 1,
  "witness_judged": 1,
  "secret_witnessed": 1,
  "tab_refused": 1,
  "shifts_resumed": 2
}
```

## 每日意图
- D1 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.06, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.90, court_the_mayor=0.03）
- D1 玛妮：`routine`（jev） — Jev 概率采样（routine=0.16, seek_company=0.00, keep_to_self=0.01, watch_over_shane=0.50, meet_lewis=0.04, sell_eggs=0.29）
- D1 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.30, seek_company=0.00, keep_to_self=0.06, dry_out=0.01, drown_sorrows=0.63, avoid_marnie=0.00）
- D1 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.74, seek_company=0.02, keep_to_self=0.01, look_after_shane=0.15, keep_bar_lively=0.08）
- D1 克林特：`stay_in_forge`（jev） — Jev 概率采样（routine=0.13, seek_company=0.00, keep_to_self=0.19, come_out_of_the_forge=0.01, stay_in_forge=0.67）
- D1 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.42, seek_company=0.01, keep_to_self=0.07, show_her_work=0.01, sell_carvings=0.49）
- D1 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.33, seek_company=0.01, keep_to_self=0.09, find_students=0.57）
- D1 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.30, seek_company=0.01, keep_to_self=0.01, meet_marnie=0.10, keep_face=0.51, patronize_arts=0.07）
- D2 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.02, keep_to_self=0.01, mind_the_shop=0.96, court_the_mayor=0.01）
- D2 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.60, seek_company=0.00, keep_to_self=0.01, watch_over_shane=0.30, meet_lewis=0.01, sell_eggs=0.08）
- D2 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=1.00, avoid_marnie=0.00）
- D2 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97）
- D2 克林特：`stay_in_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, come_out_of_the_forge=0.01, stay_in_forge=0.97）
- D2 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97）
- D2 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, find_students=0.99）
- D2 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02）
- D3 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00）
- D3 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.94, watch_over_shane=0.03, meet_lewis=0.01, sell_eggs=0.01）
- D3 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.98, avoid_marnie=0.02）
- D3 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.98）
- D3 克林特：`stay_in_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, come_out_of_the_forge=0.01, stay_in_forge=0.97）
- D3 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.08, sell_carvings=0.91）
- D3 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D3 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.01, keep_face=0.90, patronize_arts=0.09）
- D4 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D4 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.94, watch_over_shane=0.04, meet_lewis=0.00, sell_eggs=0.01）
- D4 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=1.00, avoid_marnie=0.00）
- D4 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.02, keep_to_self=0.00, look_after_shane=0.02, keep_bar_lively=0.95）
- D4 克林特：`stay_in_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, come_out_of_the_forge=0.01, stay_in_forge=0.98）
- D4 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.05, show_her_work=0.01, sell_carvings=0.93）
- D4 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, find_students=0.99）
- D4 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02）
- D5 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D5 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.97, watch_over_shane=0.01, meet_lewis=0.00, sell_eggs=0.01）
- D5 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.97, avoid_marnie=0.03）
- D5 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.98）
- D5 克林特：`stay_in_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.02, come_out_of_the_forge=0.02, stay_in_forge=0.95）
- D5 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.04, show_her_work=0.01, sell_carvings=0.95）
- D5 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D5 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02）
- D6 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D6 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.98, watch_over_shane=0.02, meet_lewis=0.00, sell_eggs=0.00）
- D6 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D6 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.02, keep_bar_lively=0.96）
- D6 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.02, come_out_of_the_forge=0.02, stay_in_forge=0.95）
- D6 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.04, show_her_work=0.01, sell_carvings=0.95）
- D6 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.03, find_students=0.97）
- D6 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.96, patronize_arts=0.03）
- D7 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00）
- D7 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.97, watch_over_shane=0.03, meet_lewis=0.00, sell_eggs=0.00）
- D7 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D7 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97）
- D7 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.97, stay_in_forge=0.02）
- D7 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, show_her_work=0.01, sell_carvings=0.99）
- D7 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, find_students=0.98）
- D7 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.99, patronize_arts=0.00）
- D8 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D8 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.95, watch_over_shane=0.04, meet_lewis=0.01, sell_eggs=0.00）
- D8 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D8 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97）
- D8 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.97, stay_in_forge=0.02）
- D8 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, show_her_work=0.01, sell_carvings=0.97）
- D8 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D8 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.99, patronize_arts=0.01）
- D9 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00）
- D9 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.91, watch_over_shane=0.09, meet_lewis=0.00, sell_eggs=0.00）
- D9 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.01, drown_sorrows=0.98, avoid_marnie=0.01）
- D9 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97）
- D9 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.01, come_out_of_the_forge=0.97, stay_in_forge=0.01）
- D9 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97）
- D9 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D9 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.99, patronize_arts=0.01）
- D10 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D10 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.96, watch_over_shane=0.04, meet_lewis=0.00, sell_eggs=0.00）
- D10 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D10 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.03, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.00, keep_bar_lively=0.96）
- D10 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01）
- D10 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97）
- D10 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D10 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.97, patronize_arts=0.03）
- D11 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D11 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.98, watch_over_shane=0.02, meet_lewis=0.00, sell_eggs=0.00）
- D11 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D11 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.00, look_after_shane=0.00, keep_bar_lively=0.99）
- D11 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01）
- D11 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97）
- D11 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D11 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02）
- D12 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00）
- D12 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.95, watch_over_shane=0.03, meet_lewis=0.02, sell_eggs=0.00）
- D12 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D12 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.00, keep_bar_lively=0.98）
- D12 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01）
- D12 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.01, sell_carvings=0.98）
- D12 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, find_students=0.98）
- D12 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, meet_marnie=0.05, keep_face=0.94, patronize_arts=0.00）
- D13 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00）
- D13 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.94, watch_over_shane=0.05, meet_lewis=0.01, sell_eggs=0.00）
- D13 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01）
- D13 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97）
- D13 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01）
- D13 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.04, show_her_work=0.01, sell_carvings=0.95）
- D13 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, find_students=0.99）
- D13 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=1.00, patronize_arts=0.00）
- D14 皮埃尔：`mind_the_shop`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00）
- D14 玛妮：`keep_to_self`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.90, watch_over_shane=0.09, meet_lewis=0.00, sell_eggs=0.01）
- D14 谢恩：`drown_sorrows`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=1.00, avoid_marnie=0.00）
- D14 格斯：`keep_bar_lively`（jev） — Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.00, keep_bar_lively=0.98）
- D14 克林特：`come_out_of_the_forge`（jev） — Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01）
- D14 莉亚：`sell_carvings`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.01, sell_carvings=0.98）
- D14 佩妮：`find_students`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00）
- D14 刘易斯：`keep_face`（jev） — Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=1.00, patronize_arts=0.00）

## 与规则版同一种子对照
| 事件 | SDK | 规则 | 差 |
|---|---:|---:|---:|
| art_bought | 3 | 4 | -1 |
| betrayed_reaction | 0 | 1 | -1 |
| drink_together | 7 | 4 | 3 |
| drinking_streak | 4 | 7 | -3 |
| exhibit_attended | 3 | 6 | -3 |
| goods_accepted | 2 | 1 | 1 |
| gossip | 0 | 12 | -12 |
| invite_accepted | 21 | 19 | 2 |
| invite_declined | 9 | 5 | 4 |
| invite_missed | 3 | 4 | -1 |
| lesson_taken | 4 | 4 | 0 |
| meeting_arranged | 3 | 5 | -2 |
| meeting_missed | 0 | 1 | -1 |
| observation | 1 | 8 | -7 |
| persuade_accepted | 0 | 3 | -3 |
| persuade_refused | 8 | 7 | 1 |
| promise_broken | 0 | 2 | -2 |
| ranch_neglected | 3 | 8 | -5 |
| rumor_reached_subject | 0 | 2 | -2 |
| rumor_started | 1 | 3 | -2 |
| sale_refused | 0 | 2 | -2 |
| secret_meeting | 3 | 3 | 0 |
| secret_promised | 0 | 2 | -2 |
| secret_refused | 0 | 1 | -1 |
| secret_witnessed | 1 | 1 | 0 |
| sell_refused | 3 | 0 | 3 |
| shift_missed | 0 | 2 | -2 |
| shifts_cut | 2 | 1 | 1 |
| shifts_resumed | 2 | 1 | 1 |
| tab_refused | 1 | 0 | 1 |
| wage_paid_late | 0 | 1 | -1 |
| wage_unpaid | 0 | 2 | -2 |
| wander | 10 | 10 | 0 |
| witness_judged | 1 | 1 | 0 |

意图差异（同一天同一人）：
- D1 皮埃尔：规则 `routine`，SDK `mind_the_shop`（Jev 概率采样（routine=0.06, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.90, court_the_mayor=0.03））
- D1 克林特：规则 `keep_to_self`，SDK `stay_in_forge`（Jev 概率采样（routine=0.13, seek_company=0.00, keep_to_self=0.19, come_out_of_the_forge=0.01, stay_in_forge=0.67））
- D1 莉亚：规则 `seek_company`，SDK `sell_carvings`（Jev 概率采样（routine=0.42, seek_company=0.01, keep_to_self=0.07, show_her_work=0.01, sell_carvings=0.49））
- D1 刘易斯：规则 `seek_company`，SDK `keep_face`（Jev 概率采样（routine=0.30, seek_company=0.01, keep_to_self=0.01, meet_marnie=0.10, keep_face=0.51, patronize_arts=0.07））
- D2 皮埃尔：规则 `court_the_mayor`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.02, keep_to_self=0.01, mind_the_shop=0.96, court_the_mayor=0.01））
- D2 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.60, seek_company=0.00, keep_to_self=0.01, watch_over_shane=0.30, meet_lewis=0.01, sell_eggs=0.08））
- D2 谢恩：规则 `routine`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=1.00, avoid_marnie=0.00））
- D2 格斯：规则 `routine`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97））
- D2 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97））
- D2 佩妮：规则 `keep_to_self`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, find_students=0.99））
- D3 皮埃尔：规则 `court_the_mayor`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00））
- D3 玛妮：规则 `routine`，SDK `keep_to_self`（Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.94, watch_over_shane=0.03, meet_lewis=0.01, sell_eggs=0.01））
- D3 谢恩：规则 `routine`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.98, avoid_marnie=0.02））
- D3 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.98））
- D3 莉亚：规则 `keep_to_self`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.08, sell_carvings=0.91））
- D3 佩妮：规则 `seek_company`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00））
- D3 刘易斯：规则 `meet_marnie`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.01, keep_face=0.90, patronize_arts=0.09））
- D4 皮埃尔：规则 `routine`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00））
- D4 谢恩：规则 `seek_company`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=1.00, avoid_marnie=0.00））
- D4 格斯：规则 `keep_to_self`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.02, keep_to_self=0.00, look_after_shane=0.02, keep_bar_lively=0.95））
- D4 克林特：规则 `keep_to_self`，SDK `stay_in_forge`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, come_out_of_the_forge=0.01, stay_in_forge=0.98））
- D4 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.05, show_her_work=0.01, sell_carvings=0.93））
- D4 佩妮：规则 `keep_to_self`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, find_students=0.99））
- D4 刘易斯：规则 `patronize_arts`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02））
- D5 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.01, seek_company=0.00, keep_to_self=0.97, watch_over_shane=0.01, meet_lewis=0.00, sell_eggs=0.01））
- D5 格斯：规则 `seek_company`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.98））
- D5 克林特：规则 `routine`，SDK `stay_in_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.02, come_out_of_the_forge=0.02, stay_in_forge=0.95））
- D5 刘易斯：规则 `routine`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02））
- D6 皮埃尔：规则 `seek_company`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00））
- D6 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.98, watch_over_shane=0.02, meet_lewis=0.00, sell_eggs=0.00））
- D6 谢恩：规则 `routine`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01））
- D6 格斯：规则 `routine`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.02, keep_bar_lively=0.96））
- D6 克林特：规则 `stay_in_forge`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.02, come_out_of_the_forge=0.02, stay_in_forge=0.95））
- D6 佩妮：规则 `routine`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.03, find_students=0.97））
- D6 刘易斯：规则 `routine`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.96, patronize_arts=0.03））
- D7 皮埃尔：规则 `seek_company`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00））
- D7 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.97, watch_over_shane=0.03, meet_lewis=0.00, sell_eggs=0.00））
- D7 谢恩：规则 `dry_out`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01））
- D7 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97））
- D7 克林特：规则 `routine`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.97, stay_in_forge=0.02））
- D7 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, show_her_work=0.01, sell_carvings=0.99））
- D7 刘易斯：规则 `seek_company`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.99, patronize_arts=0.00））
- D8 玛妮：规则 `seek_company`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.95, watch_over_shane=0.04, meet_lewis=0.01, sell_eggs=0.00））
- D8 谢恩：规则 `avoid_marnie`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01））
- D8 格斯：规则 `keep_to_self`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97））
- D8 克林特：规则 `routine`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.97, stay_in_forge=0.02））
- D8 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, show_her_work=0.01, sell_carvings=0.97））
- D8 佩妮：规则 `seek_company`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00））
- D8 刘易斯：规则 `seek_company`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.99, patronize_arts=0.01））
- D9 皮埃尔：规则 `court_the_mayor`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00））
- D9 玛妮：规则 `routine`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.91, watch_over_shane=0.09, meet_lewis=0.00, sell_eggs=0.00））
- D9 谢恩：规则 `routine`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.01, drown_sorrows=0.98, avoid_marnie=0.01））
- D9 格斯：规则 `keep_to_self`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97））
- D9 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97））
- D9 佩妮：规则 `keep_to_self`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00））
- D9 刘易斯：规则 `seek_company`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.99, patronize_arts=0.01））
- D10 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.96, watch_over_shane=0.04, meet_lewis=0.00, sell_eggs=0.00））
- D10 格斯：规则 `routine`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.03, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.00, keep_bar_lively=0.96））
- D10 克林特：规则 `routine`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01））
- D10 莉亚：规则 `seek_company`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97））
- D10 佩妮：规则 `keep_to_self`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00））
- D10 刘易斯：规则 `keep_to_self`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.97, patronize_arts=0.03））
- D11 皮埃尔：规则 `routine`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00））
- D11 玛妮：规则 `sell_eggs`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.98, watch_over_shane=0.02, meet_lewis=0.00, sell_eggs=0.00））
- D11 克林特：规则 `routine`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01））
- D11 莉亚：规则 `show_her_work`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.02, sell_carvings=0.97））
- D11 佩妮：规则 `keep_to_self`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00））
- D11 刘易斯：规则 `meet_marnie`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=0.98, patronize_arts=0.02））
- D12 皮埃尔：规则 `seek_company`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00））
- D12 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.95, watch_over_shane=0.03, meet_lewis=0.02, sell_eggs=0.00））
- D12 谢恩：规则 `seek_company`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01））
- D12 格斯：规则 `routine`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.00, keep_bar_lively=0.98））
- D12 克林特：规则 `keep_to_self`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01））
- D12 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.01, sell_carvings=0.98））
- D12 佩妮：规则 `keep_to_self`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.02, find_students=0.98））
- D12 刘易斯：规则 `keep_to_self`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, meet_marnie=0.05, keep_face=0.94, patronize_arts=0.00））
- D13 皮埃尔：规则 `routine`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, mind_the_shop=0.99, court_the_mayor=0.00））
- D13 玛妮：规则 `watch_over_shane`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.94, watch_over_shane=0.05, meet_lewis=0.01, sell_eggs=0.00））
- D13 谢恩：规则 `dry_out`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=0.99, avoid_marnie=0.01））
- D13 格斯：规则 `seek_company`，SDK `keep_bar_lively`（Jev 概率采样（routine=0.01, seek_company=0.01, keep_to_self=0.00, look_after_shane=0.01, keep_bar_lively=0.97））
- D13 克林特：规则 `stay_in_forge`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01））
- D13 莉亚：规则 `routine`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.04, show_her_work=0.01, sell_carvings=0.95））
- D13 佩妮：规则 `seek_company`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, find_students=0.99））
- D13 刘易斯：规则 `routine`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=1.00, patronize_arts=0.00））
- D14 皮埃尔：规则 `seek_company`，SDK `mind_the_shop`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, mind_the_shop=1.00, court_the_mayor=0.00））
- D14 玛妮：规则 `meet_lewis`，SDK `keep_to_self`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.90, watch_over_shane=0.09, meet_lewis=0.00, sell_eggs=0.01））
- D14 谢恩：规则 `dry_out`，SDK `drown_sorrows`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, dry_out=0.00, drown_sorrows=1.00, avoid_marnie=0.00））
- D14 克林特：规则 `routine`，SDK `come_out_of_the_forge`（Jev 概率采样（routine=0.00, seek_company=0.01, keep_to_self=0.00, come_out_of_the_forge=0.98, stay_in_forge=0.01））
- D14 莉亚：规则 `seek_company`，SDK `sell_carvings`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.01, show_her_work=0.01, sell_carvings=0.98））
- D14 佩妮：规则 `seek_company`，SDK `find_students`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, find_students=1.00））
- D14 刘易斯：规则 `routine`，SDK `keep_face`（Jev 概率采样（routine=0.00, seek_company=0.00, keep_to_self=0.00, meet_marnie=0.00, keep_face=1.00, patronize_arts=0.00））
合计：相同 21，不同 91。引擎随机流与模型独立；差异应主要来自意图选择及因此改变的分支，而不是模型改写了违约/还款结果。

## 大事记（不含溜达）
- D1 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.31, roll=0.505) 唉，不接话也罢。少喝点，阿姨求你。
- D1 afternoon 〔invite_declined〕佩妮邀克林特来上一节课，克林特婉拒了。 (p=0.267, roll=0.325) 没关系……你有空的时候再来就好。
- D1 afternoon 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.11) 太好了，今晚我给你留个靠窗的位子。
- D1 evening 〔invite_missed〕皮埃尔答应了格斯的邀请，却没有出现。
- D1 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.442, roll=0.284) 好，今晚来坐，我给你留个安静的位子。
- D2 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.653, roll=0.364) 谢谢您答应。我会好好准备这一课。
- D2 afternoon 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.667, roll=0.148) 好，莉亚，位子我留着，你来了就坐。
- D2 afternoon 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D2 evening 〔invite_missed〕莉亚答应了格斯的邀请，却没有出现。
- D2 evening 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.763, roll=0.579) 镇长肯来看，我就把最好的拿出来。
- D2 evening 〔invite_accepted〕谢恩邀克林特去酒馆坐坐，克林特答应了。 (p=0.352, roll=0.382) 行。走吧，少废话。
- D2 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D3 morning 〔invite_missed〕刘易斯答应了莉亚的邀请，却没有出现。
- D3 morning 〔rumor_started〕莉亚开始念叨：听说莉亚请人看展，对方答应了却没去。
- D3 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.239, roll=0.575) 唉，当我自说自话。少喝点，求你了。
- D3 afternoon 〔meeting_arranged〕玛妮递了话，约刘易斯到牧场私下见一面，刘易斯应了。 (p=0.65, roll=0.366)
- D3 afternoon 〔goods_accepted〕莉亚把1个木雕卖给了皮埃尔，换回 100 金。 (p=0.933, roll=0.192)
- D3 evening 〔invite_declined〕莉亚邀皮埃尔看她的作品展示，皮埃尔婉拒了。 (p=0.706, roll=0.678) 嗯，那就算了。作品我留着自己看。
- D3 evening 〔invite_accepted〕刘易斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.382, roll=0.427) 那就说定了。晚上酒馆，我做东。
- D3 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.458, roll=0.203) 好，克林特，今晚我带你来坐一会儿。
- D3 evening 〔drink_together〕克林特被谢恩拉去酒馆坐了一会儿。
- D3 evening 〔secret_meeting〕刘易斯和玛妮在牧场私下见了一面。 进来吧。我等了你好几天，门先关上。
- D3 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D4 afternoon 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.683, roll=0.01) 您又答应了……谢谢。我会好好备课。
- D4 evening 〔drink_together〕克林特被刘易斯拉去酒馆坐了一会儿。
- D4 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D5 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.268, roll=0.541) 唉，又不吭声。少喝点，阿姨不再多嘴了。
- D5 morning 〔invite_declined〕佩妮邀莉亚来上一节课，莉亚婉拒了。 (p=0.643, roll=0.964) 没关系，莉亚。你有空再来就好。
- D5 morning 〔invite_declined〕格斯邀皮埃尔去酒馆坐坐，皮埃尔婉拒了。 (p=0.653, roll=0.642)
- D5 afternoon 〔sell_refused〕莉亚带着木雕去杂货店，皮埃尔今天不想收，没收。 (p=0.935, roll=0.672)
- D5 evening 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.539, roll=0.37)
- D6 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.52, roll=0.398)
- D6 afternoon 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.706, roll=0.44)
- D6 afternoon 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.666, roll=0.113)
- D6 afternoon 〔goods_accepted〕玛妮把8个蛋卖给了皮埃尔，换回 320 金。 (p=0.94, roll=0.575)
- D6 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.108, roll=0.888)
- D6 evening 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D6 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D6 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D7 morning 〔shifts_cut〕玛妮这两天没给谢恩排班（看谢恩连着喝酒不放心）。
- D7 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.68, roll=0.459)
- D7 afternoon 〔invite_declined〕格斯邀皮埃尔去酒馆坐坐，皮埃尔婉拒了。 (p=0.653, roll=0.484)
- D7 afternoon 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D7 evening 〔invite_declined〕莉亚邀皮埃尔看她的作品展示，皮埃尔婉拒了。 (p=0.706, roll=0.427)
- D7 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.036, roll=0.969)
- D7 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D8 morning 〔meeting_arranged〕玛妮递了话，约刘易斯到铁匠铺私下见一面，刘易斯应了。 (p=0.67, roll=0.241)
- D8 morning 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.784, roll=0.068)
- D8 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.543, roll=0.43)
- D8 afternoon 〔invite_accepted〕佩妮邀克林特来上一节课，克林特答应了。 (p=0.631, roll=0.128)
- D8 afternoon 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.831, roll=0.504)
- D8 afternoon 〔secret_meeting〕刘易斯和玛妮在铁匠铺私下见了一面。
- D8 afternoon 〔observation〕你在铁匠铺看见玛妮和刘易斯：这两人平时很少这样单独凑在一起，这地方不太会碰到外人，神色有些不自在，不时朝四周看一眼。
- D8 afternoon 〔witness_judged〕克林特看见了这些：你在铁匠铺看见玛妮和刘易斯：这两人平时很少这样单独凑在一起，这地方不太会碰到外人，神色有些不自在，不时朝四周看一眼。觉得玛妮和刘易斯刚才有点不对劲，但说不准是什么。
- D8 afternoon 〔secret_witnessed〕克林特看见了这些：你在铁匠铺看见玛妮和刘易斯：这两人平时很少这样单独凑在一起，这地方不太会碰到外人，神色有些不自在，不时朝四周看一眼。他装作没留意。
- D8 evening 〔tab_refused〕谢恩想先赊一杯，格斯没答应。 (p=0.475, roll=0.712)
- D8 evening 〔lesson_taken〕克林特付了课酬，在广场上了佩妮的一堂课。
- D9 morning 〔shifts_resumed〕玛妮恢复了谢恩的排班。
- D9 afternoon 〔sell_refused〕玛妮带着蛋去杂货店，皮埃尔库房放不下了，没收。 (p=0.942, roll=0)
- D9 evening 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.72, roll=0.742)
- D10 morning 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D10 afternoon 〔invite_declined〕谢恩邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.726, roll=0.961)
- D10 evening 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.671, roll=0.144)
- D10 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.52, roll=0.346)
- D11 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.222, roll=0.69)
- D11 evening 〔meeting_arranged〕刘易斯递了话，约玛妮到农场私下见一面，玛妮应了。 (p=0.668, roll=0.501)
- D11 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.828, roll=0.009)
- D11 evening 〔drink_together〕莉亚被格斯拉去酒馆坐了一会儿。
- D11 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D11 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D12 morning 〔shifts_cut〕玛妮这两天没给谢恩排班（看谢恩连着喝酒不放心）。
- D12 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.139, roll=0.729)
- D12 morning 〔secret_meeting〕刘易斯和玛妮在农场私下见了一面。
- D12 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.03, roll=0.624)
- D12 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D12 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D13 morning 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.729, roll=0.836)
- D13 afternoon 〔sell_refused〕玛妮带着蛋去杂货店，皮埃尔库房放不下了，没收。 (p=0.942, roll=0)
- D13 afternoon 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D14 morning 〔shifts_resumed〕玛妮恢复了谢恩的排班。
- D14 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.703, roll=0.094)
- D14 afternoon 〔invite_declined〕佩妮邀莉亚来上一节课，莉亚婉拒了。 (p=0.708, roll=0.416)
- D14 afternoon 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.841, roll=0.398)
- D14 afternoon 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D14 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。

## 记忆文档体积
- 皮埃尔：memories.md 1032B，profile.md 531B，relationships.md 1356B
- 玛妮：memories.md 3942B，profile.md 583B，relationships.md 1408B
- 谢恩：memories.md 3345B，profile.md 475B，relationships.md 1184B
- 格斯：memories.md 4001B，profile.md 576B，relationships.md 1486B
- 克林特：memories.md 4384B，profile.md 528B，relationships.md 1044B
- 莉亚：memories.md 4141B，profile.md 529B，relationships.md 1218B
- 佩妮：memories.md 3976B，profile.md 513B，relationships.md 641B
- 刘易斯：memories.md 3363B，profile.md 549B，relationships.md 1564B
