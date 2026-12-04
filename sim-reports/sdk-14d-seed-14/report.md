# 真实 SDK 模拟（14 天 × 8 个 NPC，模型 grok-4.7）

- 种子 14；墙钟 4080.7 秒；金币守恒=true
- 调用 265 次（decide 113，reflect 112，speak 40）
- 状态：{"ok":263,"timeout":2}；回退 2 次；夜间回顾改写记忆 111 次
- 调用总耗时 6806.9 秒，平均 25686 ms；SDK token 累计 38172186（含重复读入的上下文，不等于账单）
- 记忆目录：`/home/box/pelican-town/sim-reports/sdk-14d-seed-14-memory`

## 事件计数
```
{
  "wander": 10,
  "persuade_refused": 9,
  "invite_declined": 7,
  "invite_accepted": 19,
  "invite_missed": 3,
  "meeting_arranged": 5,
  "art_bought": 4,
  "lesson_taken": 4,
  "drink_together": 10,
  "secret_meeting": 4,
  "ranch_neglected": 7,
  "drinking_streak": 9,
  "exhibit_attended": 2,
  "shifts_cut": 2,
  "sell_refused": 1,
  "rumor_started": 1,
  "gossip": 7,
  "tab_given": 1,
  "shifts_resumed": 2,
  "goods_accepted": 2,
  "tab_repaid": 1,
  "sale_refused": 1,
  "secret_witnessed": 1,
  "secret_promised": 1
}
```

## 每日意图
- D1 皮埃尔：`mind_the_shop`（cursor） — 第一天早上店里没人，先守柜台、盘点货。
- D1 玛妮：`watch_over_shane`（cursor） — 谢恩就在牧场，今早先盯着他。
- D1 谢恩：`keep_to_self`（cursor） — 人就在牧场，不想跟玛妮多话，干活就行。
- D1 格斯：`keep_bar_lively`（cursor） — 早上店里空着，存货齐，先把酒馆撑热闹。
- D1 克林特：`stay_in_forge`（cursor） — 早上铺里有铜矿，就该守着炉子。
- D1 莉亚：`sell_carvings`（cursor） — 不敢公开展，靠卖木雕过日子，先把作品卖出去。
- D1 佩妮：`find_students`（cursor） — 钱不多，靠教课过活，得找人来上课。
- D1 刘易斯：`meet_marnie`（cursor） — 一天才起头，想找空私下见玛妮。
- D2 皮埃尔：`seek_company`（cursor） — 昨天答应格斯没去，今天得找他把话圆上。
- D2 玛妮：`sell_eggs`（cursor） — 蛋攒了五枚，手头又紧，今天先拿去换成钱。
- D2 谢恩：`keep_to_self`（cursor） — 她昨天劝过酒，今天更不想开口，干活就行。
- D2 格斯：`keep_bar_lively`（cursor） — 昨天有人爽约，店还是得开口邀人，先把位子坐满。
- D2 克林特：`stay_in_forge`（cursor） — 铜矿还在手里，人多的地方昨天就够了。
- D2 莉亚：`sell_carvings`（cursor） — 两件木雕还攥在手里，钱没动，今天得卖出去。
- D2 佩妮：`keep_to_self`（cursor） — 昨天邀课被拒，今天先别张罗，一个人待着。
- D2 刘易斯：`patronize_arts`（cursor） — 广场上有莉亚，买件木雕也算给镇上长脸。
- D3 皮埃尔：`seek_company`（cursor） — 昨天没碰上格斯，欠的话今天还得当面说。
- D3 玛妮：`sell_eggs`（cursor） — 蛋堆到八枚，钱更紧，今天先拿去卖掉。
- D3 谢恩：`keep_to_self`（cursor） — 少说话昨天就过了，今天还是自己干活。
- D3 格斯：`keep_bar_lively`（cursor） — 昨天克林特肯坐，今天还是开门邀人，婉拒就不勉强。
- D3 克林特：`come_out_of_the_forge`（cursor） — 昨天被拉去，自己说不清。今天想自己走出铺子。
- D3 莉亚：`sell_carvings`（cursor） — 镇长买走一件，手里还有两件，今天继续卖。
- D3 佩妮：`find_students`（cursor） — 课酬到手，心里踏实些，可还得再找人上课。
- D3 刘易斯：`meet_marnie`（cursor） — 她应了牧场的约，得找没人的时候去。
- D4 皮埃尔：`mind_the_shop`（cursor） — 连着两天没见着格斯，货和钱没动，今天先守店。
- D4 玛妮：`watch_over_shane`（cursor） — 他昨夜宿醉上工，少了一枚蛋，今早我看着。
- D4 谢恩：`dry_out`（cursor） — 蛋少了一枚。不认错，但今晚想忍一忍。
- D4 格斯：`look_after_shane`（cursor） — 连着几天先顾店，谢恩的事挂着，今天看着他，汤也备着。
- D4 克林特：`stay_in_forge`（cursor） — 昨天没自己走成，今天还是守着炉子。
- D4 莉亚：`sell_carvings`（cursor） — 手里还剩一件，卖得动，今天再拿去卖。
- D4 佩妮：`keep_to_self`（cursor） — 课酬够几天，朋友刚上过课，今天不想再张罗。
- D4 刘易斯：`keep_face`（cursor） — 出了农场就该当没这回事，今天少冒险。
- D5 皮埃尔：`court_the_mayor`（cursor） — 店空着，怕大公司抢客人，得找镇长说上话。
- D5 玛妮：`sell_eggs`（cursor） — 蛋堆了十一枚，钱只剩三百八，今天拿去卖。
- D5 谢恩：`drown_sorrows`（cursor） — 昨晚没忍住，她又劝。心里堵，今晚还是想喝。
- D5 格斯：`look_after_shane`（cursor） — 昨天汤没送出去，谢恩的事不能只搁心里，今天还看着他。
- D5 克林特：`stay_in_forge`（cursor） — 自己走不出去。守着炉子，格斯来拉再说。
- D5 莉亚：`show_her_work`（cursor） — 镇长看过，心里亮了一点，今天还想让人看见。
- D5 佩妮：`find_students`（cursor） — 昨天没上课，心里有点空，今天想再找人来学。
- D5 刘易斯：`keep_face`（cursor） — 农场的事搁着。今天照旧少冒险，当个寻常镇长。
- D6 皮埃尔：`mind_the_shop`（cursor） — 昨天没见着镇长，货还压着，今天先把店守住。
- D6 玛妮：`sell_eggs`（cursor） — 十二枚蛋堆着，钱只剩三百，今天得卖。
- D6 谢恩：`drown_sorrows`（cursor） — 连着五天了，堵没散。今晚还是想喝。
- D6 格斯：`look_after_shane`（cursor） — 店昨晚热闹了，汤还没给谢恩。今天还是先看着他。
- D6 克林特：`come_out_of_the_forge`（cursor） — 昨晚没人来拉，铺子空了一晚。今天想自己走到门口。
- D6 莉亚：`show_her_work`（cursor） — 昨天没看成。佩妮在，作品还在手里，想给她看。
- D6 佩妮：`keep_to_self`（cursor） — 昨天答应了却没来，今天不想追问，也不再张罗。
- D6 刘易斯：`seek_company`（cursor） — 爽约比冒险更丢面子。佩妮在，我今天该露面。
- D7 皮埃尔：`court_the_mayor`（cursor） — 守店没人来，大公司的事得当面跟镇长说。
- D7 玛妮：`sell_eggs`（cursor） — 十二枚蛋还在，钱只剩二百二，今天拿去卖。
- D7 谢恩：`drown_sorrows`（cursor） — 这两天没班，人更堵。今晚还是想喝。
- D7 格斯：`keep_bar_lively`（cursor） — 昨晚话已点到，今天不追。店照开，人来了就招呼。
- D7 克林特：`stay_in_forge`（cursor） — 昨天步子还是别人的。今天守着炉子就好。
- D7 莉亚：`sell_carvings`（cursor） — 两天没看成，心里淡了。两件还在手里，今天拿去卖。
- D7 佩妮：`keep_to_self`（cursor） — 课约不敢再当真，人就在眼前，今天不想再张罗。
- D7 刘易斯：`seek_company`（cursor） — 佩妮的课还没补上。她在广场，我今天该露面。
- D8 皮埃尔：`mind_the_shop`（cursor） — 昨天蛋没收成，货还压着，今天守柜台看收什么。
- D8 玛妮：`sell_eggs`（cursor） — 蛋堆到十五枚，钱还是二百二，再去试试。
- D8 谢恩：`drown_sorrows`（cursor） — 钱少了，班也停着。堵着，今晚还是想喝。
- D8 格斯：`keep_bar_lively`（cursor） — 少喝的话两回了，到此为止。今天只把店招呼热闹。
- D8 克林特：`come_out_of_the_forge`（cursor） — 又空了一晚，松快没留住。今天想自己走到门口。
- D8 莉亚：`sell_carvings`（cursor） — 两件还在手里。传闻只半信，今天还是拿去卖。
- D8 佩妮：`keep_to_self`（cursor） — 课约不敢当真，闲话也不想讲，今天还是不张罗。
- D8 刘易斯：`seek_company`（cursor） — 光想没用。佩妮就在广场，今天得真露面。
- D9 皮埃尔：`court_the_mayor`（cursor） — 门没响，货没动。大公司的事今天得找镇长说。
- D9 玛妮：`sell_eggs`（cursor） — 十八枚蛋堆着，钱还停在二百二，今天再卖。
- D9 谢恩：`dry_out`（cursor） — 班恢复了，账今晚要结。想忍一忍，别再记账。
- D9 格斯：`keep_bar_lively`（cursor） — 谢恩的账今天傍晚到期，话已说清。店照开，少喝的事不提。
- D9 克林特：`stay_in_forge`（cursor） — 昨天说要出门，脚没动，更空。今天守着炉子。
- D9 莉亚：`sell_carvings`（cursor） — 传闻说过了。两件还在手里，今天专心拿去卖。
- D9 佩妮：`keep_to_self`（cursor） — 昨天不该讲那句话，今天想少见人、少开口。
- D9 刘易斯：`keep_face`（cursor） — 玛妮的名字进了传闻。今天少说话，绝不能附和。
- D10 皮埃尔：`mind_the_shop`（cursor） — 昨天花了钱，多了八个蛋，今天守店把货看住。
- D10 玛妮：`watch_over_shane`（cursor） — 夜里他又宿醉，少了三枚蛋。今早我看着他。
- D10 谢恩：`dry_out`（cursor） — 昨晚没忍住。身上没酒，账刚清，今晚再忍忍。
- D10 格斯：`keep_bar_lively`（cursor） — 账清了。今天还是开门邀人，婉拒就放过。
- D10 克林特：`routine`（cursor） — 昨天推了格斯，人更紧。今天别特意守，也别硬出门。
- D10 莉亚：`sell_carvings`（cursor） — 还剩一件。昨天卖得出去，今天把这件也拿去卖。
- D10 佩妮：`keep_to_self`（cursor） — 昨天刚上完课，课酬也够，今天不想再张罗。
- D10 刘易斯：`seek_company`（cursor） — 口袋空了，木雕不能再买。佩妮的课还欠着，今天得露面。
- D11 皮埃尔：`court_the_mayor`（cursor） — 蛋摆了一天没卖出。大公司的事得找镇长说。
- D11 玛妮：`keep_to_self`（cursor） — 嘴又漏了。谢恩歇班在家，我今天少出门。
- D11 谢恩：`drown_sorrows`（cursor） — 又停班了。忍了也没用，心里堵，今晚还是想喝。
- D11 格斯：`keep_bar_lively`（cursor） — 木雕摆上了。今天还是开门，婉拒的不拉。
- D11 克林特：`routine`（cursor） — 昨天答应了就松了。今天照旧，话还是不外传。
- D11 莉亚：`sell_carvings`（cursor） — 格斯买走一件，心里松了。手里这件，今天也拿去卖。
- D11 佩妮：`find_students`（cursor） — 歇了一天有点空，对着肯来的朋友，还想再教一节。
- D11 刘易斯：`keep_face`（cursor） — 昨天杂货店太险。今天少冒险，别再被人撞见。
- D12 皮埃尔：`mind_the_shop`（cursor） — 谢恩在传拒货的话。今天守柜台，少出去添嘴。
- D12 玛妮：`routine`（cursor） — 谢恩还歇着，蛋只有三枚。今天照常过。
- D12 谢恩：`drown_sorrows`（cursor） — 班还停着。格斯不卖也堵。今晚还是想喝。
- D12 格斯：`look_after_shane`（cursor） — 话他不接，啤酒我没卖。今天看着他，汤备着，少念。
- D12 克林特：`come_out_of_the_forge`（cursor） — 格斯的邀推了两次。今天别死守在炉后。
- D12 莉亚：`sell_carvings`（cursor） — 昨天没卖成，课酬付了。手里两件，今天拿去卖。
- D12 佩妮：`keep_to_self`（cursor） — 昨天莉亚刚上过课，课酬够用，今天先不张罗。
- D12 刘易斯：`seek_company`（cursor） — 安稳不等于补课。佩妮在广场，今天得真露面。
- D13 皮埃尔：`mind_the_shop`（cursor） — 木雕和蛋都压着，钱又少了。今天继续守柜台。
- D13 玛妮：`meet_lewis`（cursor） — 刘易斯约在酒馆，我应了，想私下见他，得瞒着。
- D13 谢恩：`drown_sorrows`（cursor） — 班恢复了，也不谢。堵还在，今晚还是想喝。
- D13 格斯：`routine`（cursor） — 昨天想看着他，硬凑不上。今天店照开，不特意找人。
- D13 克林特：`stay_in_forge`（cursor） — 昨天说要出门，脚还在炉边。今天守着。
- D13 莉亚：`show_her_work`（cursor） — 手里还剩一件。佩妮还没看过，今天想给她看。
- D13 佩妮：`find_students`（cursor） — 昨天没上课有点空，对着肯来的朋友，还想再教一节。
- D13 刘易斯：`keep_face`（cursor） — 酒馆太敞，不该私下见。今天少冒险，别被人撞见。
- D14 皮埃尔：`court_the_mayor`（cursor） — 连着守店货不动。大公司的事今天得找镇长说。
- D14 玛妮：`keep_to_self`（cursor） — 格斯知道了。今天少出门，少说话，这事瞒着。
- D14 谢恩：`drown_sorrows`（cursor） — 堵是轻了点。酒在手里，今晚还是想喝。
- D14 格斯：`routine`（cursor） — 答应了的话烂在肚子里。今天店照开，不找人说话。
- D14 克林特：`routine`（cursor） — 答应了也没松。今天不硬守，也不硬出门。
- D14 莉亚：`show_her_work`（cursor） — 镇长又看了，心里亮着。佩妮还没看过，今天给她看。
- D14 佩妮：`keep_to_self`（cursor） — 昨天他没钱没应下，我不追问，今天不想再张罗。
- D14 刘易斯：`keep_face`（cursor） — 酒馆那场得装作没有。口袋空，今天少冒险。

## 与规则版同一种子对照
| 事件 | SDK | 规则 | 差 |
|---|---:|---:|---:|
| art_bought | 4 | 3 | 1 |
| ask_treat_refused | 0 | 1 | -1 |
| betrayed_reaction | 0 | 1 | -1 |
| confronted | 0 | 1 | -1 |
| drink_together | 10 | 4 | 6 |
| drinking_streak | 9 | 6 | 3 |
| exhibit_attended | 2 | 6 | -4 |
| goods_accepted | 2 | 2 | 0 |
| gossip | 7 | 7 | 0 |
| invite_accepted | 19 | 18 | 1 |
| invite_declined | 7 | 7 | 0 |
| invite_missed | 3 | 4 | -1 |
| lesson_taken | 4 | 4 | 0 |
| meeting_arranged | 5 | 4 | 1 |
| meeting_declined | 0 | 1 | -1 |
| meeting_missed | 0 | 1 | -1 |
| persuade_accepted | 0 | 3 | -3 |
| persuade_refused | 9 | 9 | 0 |
| promise_broken | 0 | 3 | -3 |
| ranch_neglected | 7 | 5 | 2 |
| rumor_started | 1 | 4 | -3 |
| sale_refused | 1 | 1 | 0 |
| secret_meeting | 4 | 3 | 1 |
| secret_promised | 1 | 0 | 1 |
| secret_witnessed | 1 | 1 | 0 |
| sell_refused | 1 | 0 | 1 |
| shift_missed | 0 | 1 | -1 |
| shifts_cut | 2 | 2 | 0 |
| shifts_resumed | 2 | 2 | 0 |
| tab_given | 1 | 0 | 1 |
| tab_repaid | 1 | 0 | 1 |
| wage_paid_late | 0 | 1 | -1 |
| wage_unpaid | 0 | 1 | -1 |
| wander | 10 | 10 | 0 |

意图差异（同一天同一人）：
- D1 皮埃尔：规则 `routine`，SDK `mind_the_shop`（第一天早上店里没人，先守柜台、盘点货。）
- D1 玛妮：规则 `routine`，SDK `watch_over_shane`（谢恩就在牧场，今早先盯着他。）
- D1 谢恩：规则 `drown_sorrows`，SDK `keep_to_self`（人就在牧场，不想跟玛妮多话，干活就行。）
- D1 克林特：规则 `keep_to_self`，SDK `stay_in_forge`（早上铺里有铜矿，就该守着炉子。）
- D1 莉亚：规则 `seek_company`，SDK `sell_carvings`（不敢公开展，靠卖木雕过日子，先把作品卖出去。）
- D1 刘易斯：规则 `seek_company`，SDK `meet_marnie`（一天才起头，想找空私下见玛妮。）
- D2 皮埃尔：规则 `court_the_mayor`，SDK `seek_company`（昨天答应格斯没去，今天得找他把话圆上。）
- D2 玛妮：规则 `watch_over_shane`，SDK `sell_eggs`（蛋攒了五枚，手头又紧，今天先拿去换成钱。）
- D2 谢恩：规则 `routine`，SDK `keep_to_self`（她昨天劝过酒，今天更不想开口，干活就行。）
- D2 格斯：规则 `routine`，SDK `keep_bar_lively`（昨天有人爽约，店还是得开口邀人，先把位子坐满。）
- D2 莉亚：规则 `routine`，SDK `sell_carvings`（两件木雕还攥在手里，钱没动，今天得卖出去。）
- D2 刘易斯：规则 `keep_face`，SDK `patronize_arts`（广场上有莉亚，买件木雕也算给镇上长脸。）
- D3 皮埃尔：规则 `court_the_mayor`，SDK `seek_company`（昨天没碰上格斯，欠的话今天还得当面说。）
- D3 玛妮：规则 `routine`，SDK `sell_eggs`（蛋堆到八枚，钱更紧，今天先拿去卖掉。）
- D3 谢恩：规则 `routine`，SDK `keep_to_self`（少说话昨天就过了，今天还是自己干活。）
- D3 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（昨天克林特肯坐，今天还是开门邀人，婉拒就不勉强。）
- D3 克林特：规则 `stay_in_forge`，SDK `come_out_of_the_forge`（昨天被拉去，自己说不清。今天想自己走出铺子。）
- D3 莉亚：规则 `keep_to_self`，SDK `sell_carvings`（镇长买走一件，手里还有两件，今天继续卖。）
- D3 佩妮：规则 `seek_company`，SDK `find_students`（课酬到手，心里踏实些，可还得再找人上课。）
- D4 皮埃尔：规则 `routine`，SDK `mind_the_shop`（连着两天没见着格斯，货和钱没动，今天先守店。）
- D4 玛妮：规则 `keep_to_self`，SDK `watch_over_shane`（他昨夜宿醉上工，少了一枚蛋，今早我看着。）
- D4 谢恩：规则 `seek_company`，SDK `dry_out`（蛋少了一枚。不认错，但今晚想忍一忍。）
- D4 格斯：规则 `keep_to_self`，SDK `look_after_shane`（连着几天先顾店，谢恩的事挂着，今天看着他，汤也备着。）
- D4 克林特：规则 `keep_to_self`，SDK `stay_in_forge`（昨天没自己走成，今天还是守着炉子。）
- D4 莉亚：规则 `routine`，SDK `sell_carvings`（手里还剩一件，卖得动，今天再拿去卖。）
- D4 刘易斯：规则 `patronize_arts`，SDK `keep_face`（出了农场就该当没这回事，今天少冒险。）
- D5 皮埃尔：规则 `mind_the_shop`，SDK `court_the_mayor`（店空着，怕大公司抢客人，得找镇长说上话。）
- D5 玛妮：规则 `watch_over_shane`，SDK `sell_eggs`（蛋堆了十一枚，钱只剩三百八，今天拿去卖。）
- D5 格斯：规则 `seek_company`，SDK `look_after_shane`（昨天汤没送出去，谢恩的事不能只搁心里，今天还看着他。）
- D5 克林特：规则 `routine`，SDK `stay_in_forge`（自己走不出去。守着炉子，格斯来拉再说。）
- D5 莉亚：规则 `sell_carvings`，SDK `show_her_work`（镇长看过，心里亮了一点，今天还想让人看见。）
- D5 刘易斯：规则 `routine`，SDK `keep_face`（农场的事搁着。今天照旧少冒险，当个寻常镇长。）
- D6 皮埃尔：规则 `seek_company`，SDK `mind_the_shop`（昨天没见着镇长，货还压着，今天先把店守住。）
- D6 玛妮：规则 `watch_over_shane`，SDK `sell_eggs`（十二枚蛋堆着，钱只剩三百，今天得卖。）
- D6 谢恩：规则 `routine`，SDK `drown_sorrows`（连着五天了，堵没散。今晚还是想喝。）
- D6 格斯：规则 `routine`，SDK `look_after_shane`（店昨晚热闹了，汤还没给谢恩。今天还是先看着他。）
- D6 克林特：规则 `stay_in_forge`，SDK `come_out_of_the_forge`（昨晚没人来拉，铺子空了一晚。今天想自己走到门口。）
- D6 莉亚：规则 `sell_carvings`，SDK `show_her_work`（昨天没看成。佩妮在，作品还在手里，想给她看。）
- D6 佩妮：规则 `routine`，SDK `keep_to_self`（昨天答应了却没来，今天不想追问，也不再张罗。）
- D6 刘易斯：规则 `routine`，SDK `seek_company`（爽约比冒险更丢面子。佩妮在，我今天该露面。）
- D7 皮埃尔：规则 `seek_company`，SDK `court_the_mayor`（守店没人来，大公司的事得当面跟镇长说。）
- D7 玛妮：规则 `watch_over_shane`，SDK `sell_eggs`（十二枚蛋还在，钱只剩二百二，今天拿去卖。）
- D7 谢恩：规则 `dry_out`，SDK `drown_sorrows`（这两天没班，人更堵。今晚还是想喝。）
- D7 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（昨晚话已点到，今天不追。店照开，人来了就招呼。）
- D7 克林特：规则 `routine`，SDK `stay_in_forge`（昨天步子还是别人的。今天守着炉子就好。）
- D7 莉亚：规则 `routine`，SDK `sell_carvings`（两天没看成，心里淡了。两件还在手里，今天拿去卖。）
- D7 佩妮：规则 `find_students`，SDK `keep_to_self`（课约不敢再当真，人就在眼前，今天不想再张罗。）
- D8 玛妮：规则 `seek_company`，SDK `sell_eggs`（蛋堆到十五枚，钱还是二百二，再去试试。）
- D8 谢恩：规则 `avoid_marnie`，SDK `drown_sorrows`（钱少了，班也停着。堵着，今晚还是想喝。）
- D8 格斯：规则 `keep_to_self`，SDK `keep_bar_lively`（少喝的话两回了，到此为止。今天只把店招呼热闹。）
- D8 克林特：规则 `routine`，SDK `come_out_of_the_forge`（又空了一晚，松快没留住。今天想自己走到门口。）
- D8 莉亚：规则 `routine`，SDK `sell_carvings`（两件还在手里。传闻只半信，今天还是拿去卖。）
- D8 佩妮：规则 `seek_company`，SDK `keep_to_self`（课约不敢当真，闲话也不想讲，今天还是不张罗。）
- D9 皮埃尔：规则 `routine`，SDK `court_the_mayor`（门没响，货没动。大公司的事今天得找镇长说。）
- D9 玛妮：规则 `meet_lewis`，SDK `sell_eggs`（十八枚蛋堆着，钱还停在二百二，今天再卖。）
- D9 谢恩：规则 `seek_company`，SDK `dry_out`（班恢复了，账今晚要结。想忍一忍，别再记账。）
- D9 格斯：规则 `seek_company`，SDK `keep_bar_lively`（谢恩的账今天傍晚到期，话已说清。店照开，少喝的事不提。）
- D9 莉亚：规则 `routine`，SDK `sell_carvings`（传闻说过了。两件还在手里，今天专心拿去卖。）
- D9 佩妮：规则 `routine`，SDK `keep_to_self`（昨天不该讲那句话，今天想少见人、少开口。）
- D9 刘易斯：规则 `meet_marnie`，SDK `keep_face`（玛妮的名字进了传闻。今天少说话，绝不能附和。）
- D10 皮埃尔：规则 `court_the_mayor`，SDK `mind_the_shop`（昨天花了钱，多了八个蛋，今天守店把货看住。）
- D10 玛妮：规则 `routine`，SDK `watch_over_shane`（夜里他又宿醉，少了三枚蛋。今早我看着他。）
- D10 谢恩：规则 `drown_sorrows`，SDK `dry_out`（昨晚没忍住。身上没酒，账刚清，今晚再忍忍。）
- D10 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（账清了。今天还是开门邀人，婉拒就放过。）
- D10 克林特：规则 `come_out_of_the_forge`，SDK `routine`（昨天推了格斯，人更紧。今天别特意守，也别硬出门。）
- D10 莉亚：规则 `routine`，SDK `sell_carvings`（还剩一件。昨天卖得出去，今天把这件也拿去卖。）
- D10 佩妮：规则 `routine`，SDK `keep_to_self`（昨天刚上完课，课酬也够，今天不想再张罗。）
- D11 皮埃尔：规则 `mind_the_shop`，SDK `court_the_mayor`（蛋摆了一天没卖出。大公司的事得找镇长说。）
- D11 玛妮：规则 `routine`，SDK `keep_to_self`（嘴又漏了。谢恩歇班在家，我今天少出门。）
- D11 格斯：规则 `look_after_shane`，SDK `keep_bar_lively`（木雕摆上了。今天还是开门，婉拒的不拉。）
- D11 莉亚：规则 `seek_company`，SDK `sell_carvings`（格斯买走一件，心里松了。手里这件，今天也拿去卖。）
- D11 佩妮：规则 `routine`，SDK `find_students`（歇了一天有点空，对着肯来的朋友，还想再教一节。）
- D11 刘易斯：规则 `routine`，SDK `keep_face`（昨天杂货店太险。今天少冒险，别再被人撞见。）
- D12 皮埃尔：规则 `routine`，SDK `mind_the_shop`（谢恩在传拒货的话。今天守柜台，少出去添嘴。）
- D12 谢恩：规则 `routine`，SDK `drown_sorrows`（班还停着。格斯不卖也堵。今晚还是想喝。）
- D12 格斯：规则 `routine`，SDK `look_after_shane`（话他不接，啤酒我没卖。今天看着他，汤备着，少念。）
- D12 克林特：规则 `seek_company`，SDK `come_out_of_the_forge`（格斯的邀推了两次。今天别死守在炉后。）
- D12 佩妮：规则 `seek_company`，SDK `keep_to_self`（昨天莉亚刚上过课，课酬够用，今天先不张罗。）
- D13 皮埃尔：规则 `court_the_mayor`，SDK `mind_the_shop`（木雕和蛋都压着，钱又少了。今天继续守柜台。）
- D13 玛妮：规则 `sell_eggs`，SDK `meet_lewis`（刘易斯约在酒馆，我应了，想私下见他，得瞒着。）
- D13 谢恩：规则 `routine`，SDK `drown_sorrows`（班恢复了，也不谢。堵还在，今晚还是想喝。）
- D13 格斯：规则 `look_after_shane`，SDK `routine`（昨天想看着他，硬凑不上。今天店照开，不特意找人。）
- D13 莉亚：规则 `sell_carvings`，SDK `show_her_work`（手里还剩一件。佩妮还没看过，今天想给她看。）
- D13 佩妮：规则 `routine`，SDK `find_students`（昨天没上课有点空，对着肯来的朋友，还想再教一节。）
- D13 刘易斯：规则 `routine`，SDK `keep_face`（酒馆太敞，不该私下见。今天少冒险，别被人撞见。）
- D14 皮埃尔：规则 `keep_to_self`，SDK `court_the_mayor`（连着守店货不动。大公司的事今天得找镇长说。）
- D14 玛妮：规则 `seek_company`，SDK `keep_to_self`（格斯知道了。今天少出门，少说话，这事瞒着。）
- D14 格斯：规则 `look_after_shane`，SDK `routine`（答应了的话烂在肚子里。今天店照开，不找人说话。）
- D14 克林特：规则 `keep_to_self`，SDK `routine`（答应了也没松。今天不硬守，也不硬出门。）
- D14 莉亚：规则 `routine`，SDK `show_her_work`（镇长又看了，心里亮着。佩妮还没看过，今天给她看。）
- D14 佩妮：规则 `find_students`，SDK `keep_to_self`（昨天他没钱没应下，我不追问，今天不想再张罗。）
- D14 刘易斯：规则 `seek_company`，SDK `keep_face`（酒馆那场得装作没有。口袋空，今天少冒险。）
合计：相同 20，不同 92。引擎随机流与模型独立；差异应主要来自意图选择及因此改变的分支，而不是模型改写了违约/还款结果。

## 大事记（不含溜达）
- D1 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.41, roll=0.505) 好吧，当我多嘴。晚饭记得吃。
- D1 afternoon 〔invite_declined〕佩妮邀克林特来上一节课，克林特婉拒了。 (p=0.267, roll=0.325) 没关系……是我唐突了。
- D1 afternoon 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.11) 好，门开着。你来了，热汤给你留着。
- D1 evening 〔invite_missed〕皮埃尔答应了格斯的邀请，却没有出现。
- D1 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.442, roll=0.284) 克林特，位子给你留着，来了就喝一杯。
- D2 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.653, roll=0.364) 谢谢您……我会好好准备的。
- D2 morning 〔meeting_arranged〕刘易斯递了话，约玛妮到牧场私下见一面，玛妮应了。 (p=0.636, roll=0.467)
- D2 morning 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.419, roll=0.933) 没关系，佩妮。想来的时候，门开着。
- D2 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.57, roll=0.208)
- D2 afternoon 〔lesson_taken〕刘易斯付了课酬，在广场上了佩妮的一堂课。
- D2 evening 〔invite_declined〕刘易斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.38, roll=0.382) 无妨。克林特向来实在，改日再说便是。
- D2 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D3 morning 〔invite_accepted〕佩妮邀莉亚来上一节课，莉亚答应了。 (p=0.647, roll=0.575) 谢谢你肯来……我会认真教的。
- D3 morning 〔meeting_arranged〕刘易斯递了话，约玛妮到农场私下见一面，玛妮应了。 (p=0.637, roll=0.326)
- D3 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.394, roll=0.366)
- D3 afternoon 〔lesson_taken〕莉亚付了课酬，在广场上了佩妮的一堂课。
- D3 afternoon 〔secret_meeting〕刘易斯和玛妮在农场私下见了一面。 能私下见你就好。出了这门，谁也别提。
- D3 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.818, roll=0.68) 那就好，克林特。老位子给你留着。
- D3 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D3 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D4 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.395, roll=0.901) 又没接话。你歇着，我去喂鸡。
- D4 afternoon 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.806, roll=0.09) ……谢谢。那我把作品摆出来给你看。
- D4 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D4 evening 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D4 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D4 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D5 morning 〔invite_accepted〕佩妮邀刘易斯来上一节课，刘易斯答应了。 (p=0.681, roll=0.541) 谢谢您还愿意来……我会认真教。
- D5 morning 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.672, roll=0.555) 那就好，莉亚。门开着，你来了有位子。
- D5 afternoon 〔invite_missed〕刘易斯答应了佩妮的邀请，却没有出现。
- D5 evening 〔drink_together〕莉亚被格斯拉去酒馆坐了一会儿。
- D5 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D5 night 〔drinking_streak〕谢恩已经连着5天去喝酒了。
- D6 morning 〔meeting_arranged〕刘易斯递了话，约玛妮到牧场私下见一面，玛妮应了。 (p=0.658, roll=0.568)
- D6 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.116, roll=0.921) 你不接话。我在，也不问了。
- D6 afternoon 〔invite_accepted〕刘易斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.743, roll=0.659) 好。克林特肯来，今晚酒馆见。
- D6 afternoon 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.42, roll=0.08) 那就好。门还开着，佩妮，你来了有位子。
- D6 afternoon 〔secret_meeting〕刘易斯和玛妮在牧场私下见了一面。 又见着你了。这事还是只留在牧场。
- D6 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.03, roll=0.459) 行，谢恩。不想说就不说，汤还热着。
- D6 evening 〔drink_together〕克林特被刘易斯拉去酒馆坐了一会儿。
- D6 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。
- D6 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 3 枚鸡蛋。
- D6 night 〔drinking_streak〕谢恩已经连着6天去喝酒了。
- D7 morning 〔shifts_cut〕玛妮这两天没给谢恩排班（看谢恩连着喝酒不放心）。
- D7 afternoon 〔sell_refused〕玛妮带着蛋去杂货店，皮埃尔今天不想收，没收。 (p=0.94, roll=0.961) 今天不收。蛋我先拎回去。
- D7 afternoon 〔rumor_started〕玛妮开始念叨：听说皮埃尔拒收了玛妮的货。
- D7 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.03, roll=0.405) 好，谢恩。这句我说完了，你坐着吧。
- D7 night 〔drinking_streak〕谢恩已经连着7天去喝酒了。
- D8 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.03, roll=0.513) 嘴又没管住。你歇着吧。
- D8 afternoon 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.435, roll=0.273) 好，佩妮。老位子还在，来了就坐。
- D8 evening 〔tab_given〕谢恩身上不够，格斯把酒记在账上，说明天傍晚结。 (p=0.475, roll=0.386) 谢恩，这杯先记账。明天傍晚结就行。
- D8 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。
- D8 night 〔drinking_streak〕谢恩已经连着8天去喝酒了。
- D9 morning 〔shifts_resumed〕玛妮恢复了谢恩的排班。
- D9 morning 〔invite_accepted〕佩妮邀莉亚来上一节课，莉亚答应了。 (p=0.672, roll=0.149) 谢谢你肯再来……我会认真教。
- D9 morning 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.366) 那就好，皮埃尔。位子给你留着。
- D9 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.423, roll=0.393)
- D9 afternoon 〔invite_declined〕格斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.47, roll=0.656) 没关系，克林特。想坐的时候，位子还在。
- D9 afternoon 〔goods_accepted〕玛妮把8个蛋卖给了皮埃尔，换回 320 金。 (p=0.94, roll=0.858)
- D9 afternoon 〔lesson_taken〕莉亚付了课酬，在广场上了佩妮的一堂课。
- D9 evening 〔tab_repaid〕谢恩把昨天的酒钱还给了格斯。 (p=0.526, roll=0.151) ……还清了。别提了。
- D9 evening 〔drink_together〕皮埃尔被格斯拉去酒馆坐了一会儿。
- D9 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 3 枚鸡蛋。
- D9 night 〔drinking_streak〕谢恩已经连着9天去喝酒了。
- D10 morning 〔meeting_arranged〕刘易斯递了话，约玛妮到杂货店私下见一面，玛妮应了。 (p=0.669, roll=0.346)
- D10 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.214, roll=0.498) 又不吭声。鸡我去看，你在就行。
- D10 afternoon 〔invite_accepted〕刘易斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.395, roll=0.027) 说定了。克林特，今晚我在酒馆等你。
- D10 afternoon 〔secret_meeting〕刘易斯和玛妮在杂货店私下见了一面。 这地方不稳当。见过就走，别让人撞见。
- D10 evening 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.451, roll=0.501) 没关系，佩妮。不想来就不来，门还开着。
- D10 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.384, roll=0.009)
- D10 evening 〔drink_together〕克林特被刘易斯拉去酒馆坐了一会儿。
- D10 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 3 枚鸡蛋。
- D10 night 〔drinking_streak〕谢恩已经连着10天去喝酒了。
- D11 morning 〔shifts_cut〕玛妮这两天没给谢恩排班（看谢恩连着喝酒不放心）。
- D11 afternoon 〔invite_accepted〕佩妮邀莉亚来上一节课，莉亚答应了。 (p=0.7, roll=0.498) 谢谢你……有你来，我就安心些。
- D11 afternoon 〔invite_declined〕格斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.47, roll=0.668) 没关系。不想来就不拉你，克林特。
- D11 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.03, roll=0.624) 行，谢恩。我闭嘴，位子还是你的。
- D11 evening 〔sale_refused〕谢恩想买啤酒，格斯摇头没卖。 (p=0.21, roll=0.062) 谢恩，啤酒这回不卖。要汤跟我说。
- D11 evening 〔lesson_taken〕莉亚付了课酬，在广场上了佩妮的一堂课。
- D12 afternoon 〔goods_accepted〕莉亚把1个木雕卖给了皮埃尔，换回 100 金。 (p=0.933, roll=0.404)
- D12 evening 〔meeting_arranged〕刘易斯递了话，约玛妮到酒馆私下见一面，玛妮应了。 (p=0.691, roll=0.394)
- D13 morning 〔shifts_resumed〕玛妮恢复了谢恩的排班。
- D13 morning 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.828, roll=0.141) 你又答应了。那我把这件摆出来。
- D13 morning 〔invite_declined〕佩妮想请刘易斯上课，对方囊中羞涩，没有应下。 (p=0, roll=0.875) 没关系……您不必为这个为难。
- D13 morning 〔secret_meeting〕刘易斯和玛妮在酒馆私下见了一面。 这地方我就不该约。见过了，快分开。
- D13 morning 〔secret_witnessed〕格斯撞见了这件事，装作什么也没看见。
- D13 afternoon 〔secret_promised〕玛妮拜托格斯别把看到的事说出去，格斯答应了。 (p=0.503, roll=0.094)
- D13 afternoon 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D13 evening 〔invite_accepted〕格斯邀克林特去酒馆坐坐，克林特答应了。 (p=0.467, roll=0.287) 好，克林特。老位子还在，来了就坐。
- D14 morning 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.702, roll=0.51)
- D14 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.171, roll=0.433)
- D14 afternoon 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.665, roll=0.568)
- D14 evening 〔invite_missed〕皮埃尔答应了格斯的邀请，却没有出现。
- D14 evening 〔drink_together〕克林特被格斯拉去酒馆坐了一会儿。
- D14 evening 〔drink_together〕莉亚被格斯拉去酒馆坐了一会儿。
- D14 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D14 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。

## 记忆文档体积
- 皮埃尔：memories.md 1023B，profile.md 528B，relationships.md 1356B
- 玛妮：memories.md 2861B，profile.md 592B，relationships.md 1408B
- 谢恩：memories.md 3922B，profile.md 508B，relationships.md 1184B
- 格斯：memories.md 2763B，profile.md 513B，relationships.md 1486B
- 克林特：memories.md 3233B，profile.md 522B，relationships.md 1044B
- 莉亚：memories.md 3425B，profile.md 517B，relationships.md 1218B
- 佩妮：memories.md 3776B，profile.md 495B，relationships.md 641B
- 刘易斯：memories.md 3978B，profile.md 531B，relationships.md 1564B
