# 真实 SDK 模拟（7 天 × 8 个 NPC，模型 grok-4.7）

- 种子 1；墙钟 1378.6 秒；金币守恒=true
- 调用 120 次（decide 56，reflect 56，speak 8）
- 状态：{"ok":120}；回退 0 次；夜间回顾改写记忆 56 次
- 调用总耗时 2434.1 秒，平均 20284 ms；SDK token 累计 10623710（含重复读入的上下文，不等于账单）
- 记忆目录：`/home/box/pelican-town/sim-reports/sdk-7d-memory`

## 事件计数
```
{
  "persuade_refused": 5,
  "invite_accepted": 9,
  "meeting_arranged": 2,
  "exhibit_attended": 3,
  "wander": 4,
  "drink_together": 3,
  "secret_meeting": 2,
  "persuade_accepted": 1,
  "invite_declined": 9,
  "invite_missed": 2,
  "promise_kept": 1,
  "goods_accepted": 1,
  "art_bought": 2,
  "meeting_declined": 1,
  "ranch_neglected": 3,
  "drinking_streak": 3,
  "lesson_taken": 1,
  "shift_missed": 1
}
```

## 每日意图
- D1 皮埃尔：`mind_the_shop`（cursor） — 早上店里没人，种子和面包还在，先把店守好。
- D1 玛妮：`watch_over_shane`（cursor） — 谢恩就在牧场，我放心不下他。
- D1 谢恩：`drown_sorrows`（cursor） — 心情差，心里发闷，晚上想去酒馆喝。
- D1 格斯：`keep_bar_lively`（cursor） — 早上店空、存货够，先把场子热起来。
- D1 克林特：`stay_in_forge`（cursor） — 早上没人，铜矿还在，守着炉子就好。
- D1 莉亚：`sell_carvings`（cursor） — 手里有木头，日子还是靠卖木雕。
- D1 佩妮：`find_students`（cursor） — 钱不多，靠教课才体面，今天想找学生。
- D1 刘易斯：`meet_marnie`（cursor） — 头一天清静，最想找玛妮私下见一面。
- D2 皮埃尔：`mind_the_shop`（cursor） — 昨天跟格斯去酒馆，货一点没动。今天把门看着。
- D2 玛妮：`sell_eggs`（cursor） — 钱紧了，蛋攒了五只，得拿去换点钱。
- D2 谢恩：`drown_sorrows`（cursor） — 劝过也没用，闷还在，晚上还是想喝。
- D2 格斯：`look_after_shane`（cursor） — 昨天他没来，我说今天看着。汤还在。
- D2 克林特：`stay_in_forge`（cursor） — 想出去的念头又灭了，炉子还热，人就留在铺里。
- D2 莉亚：`sell_carvings`（cursor） — 昨天雕好一件，钱没动，今天得卖出去。
- D2 佩妮：`find_students`（cursor） — 昨天应酬了一天，学生还没着落，今天先把课找着。
- D2 刘易斯：`keep_face`（cursor） — 昨天店里人多，今天少冒险，先把体面守住。
- D3 皮埃尔：`court_the_mayor`（cursor） — 守了两天货没动。客人不是守出来的，今天去找镇长。
- D3 玛妮：`sell_eggs`（cursor） — 蛋攒到八只，钱更紧，今天得卖出去。
- D3 谢恩：`drown_sorrows`（cursor） — 昨晚忍完更闷，不是不想喝，今晚还想喝。
- D3 格斯：`keep_bar_lively`（cursor） — 昨天场子冷，账也没动。先把店做热，他来了有地方坐。
- D3 克林特：`come_out_of_the_forge`（cursor） — 昨天推了格斯和刘易斯，今天想出去露个面。
- D3 莉亚：`keep_to_self`（cursor） — 镇长拒了，格斯的约也没去，今天想躲开人。
- D3 佩妮：`keep_to_self`（cursor） — 昨天被镇长婉拒，脸还热着，今天不想再张罗。
- D3 刘易斯：`patronize_arts`（cursor） — 昨天推了莉亚的展示，今天该捧一捧她的作品。
- D4 皮埃尔：`mind_the_shop`（cursor） — 昨天花了三百二收蛋，镇长没见着。今天先把货看着。
- D4 玛妮：`watch_over_shane`（cursor） — 他那晚没喝我还记着，人在跟前，仍不放心。
- D4 谢恩：`drown_sorrows`（cursor） — 闷没散，手里有酒，今天还是想喝。
- D4 格斯：`look_after_shane`（cursor） — 账能动了，汤却没动。今天看着他，来了就请他喝。
- D4 克林特：`come_out_of_the_forge`（cursor） — 露脸还没着落，今天还是想出去走走。
- D4 莉亚：`sell_carvings`（cursor） — 躲了一天什么也没卖。两件还在手里，今天拿去卖。
- D4 佩妮：`find_students`（cursor） — 缩了一天，学生仍没有。体面得靠自己找课，今天再试试。
- D4 刘易斯：`patronize_arts`（cursor） — 昨天没买成，今天她就在广场，该把木雕捧上。
- D5 皮埃尔：`court_the_mayor`（cursor） — 守着卖不掉。八个蛋还在，今天去找镇长。
- D5 玛妮：`meet_lewis`（cursor） — 好几天没见着他，这事只能私下说。
- D5 谢恩：`drown_sorrows`（cursor） — 两个人都念过了，闷更紧，还是想喝。
- D5 格斯：`keep_bar_lively`（cursor） — 昨天话到了，他没接。今天不逼，先把店做热。
- D5 克林特：`stay_in_forge`（cursor） — 连着两天想出去，露脸仍没着落。今天守炉，矿还在。
- D5 莉亚：`sell_carvings`（cursor） — 还剩一件。昨天卖出去了，今天把这件也拿去卖。
- D5 佩妮：`find_students`（cursor） — 昨天话咽回去了，钱还是紧。今天得把找课说出口。
- D5 刘易斯：`patronize_arts`（cursor） — 作品看过了，木雕还在她手里，今天该买下来。
- D6 皮埃尔：`mind_the_shop`（cursor） — 昨天答应了格斯，蛋还是没动。今天把柜台看着。
- D6 玛妮：`watch_over_shane`（cursor） — 他宿醉上工，蛋都少了，人在跟前我放不下。
- D6 谢恩：`drown_sorrows`（cursor） — 少了一枚蛋，更堵，还是想喝，不想说。
- D6 格斯：`routine`（cursor） — 门开着就有生意。今天照常营业，话不再说第二遍。
- D6 克林特：`come_out_of_the_forge`（cursor） — 格斯又被我推了一次。今天想出门，别再躲在炉边。
- D6 莉亚：`sell_carvings`（cursor） — 昨天没卖成，手里又有两件，今天拿去卖。
- D6 佩妮：`find_students`（cursor） — 课还是没有，钱也紧。和莉亚不那么慌，找课的话今天想说出来。
- D6 刘易斯：`keep_face`（cursor） — 她没应，脸上不好看，今天少冒险，把体面守住。
- D7 皮埃尔：`mind_the_shop`（cursor） — 坐酒馆心里松，八个蛋还在。今天把柜台守住。
- D7 玛妮：`sell_eggs`（cursor） — 钱又紧了，蛋有九只，得拿去换成钱。
- D7 谢恩：`dry_out`（cursor） — 连着两晚砸活，今晚想忍一忍，别再少蛋。
- D7 格斯：`look_after_shane`（cursor） — 店已经稳了。汤留了这些天，今天他来了就请他喝。
- D7 克林特：`stay_in_forge`（cursor） — 昨天嘴上要出门，刘易斯一邀又推了。今天老实守炉。
- D7 莉亚：`sell_carvings`（cursor） — 还剩一件。昨天镇长买过，今天把这件也卖了。
- D7 佩妮：`keep_to_self`（cursor） — 课酬已经到手。答应格斯却没去，今天不想再张罗。
- D7 刘易斯：`meet_marnie`（cursor） — 木雕已买下，冷了一天，还是想私下见玛妮。

## 与规则版同一种子对照
| 事件 | SDK | 规则 | 差 |
|---|---:|---:|---:|
| art_bought | 2 | 2 | 0 |
| drink_together | 3 | 3 | 0 |
| drinking_streak | 3 | 4 | -1 |
| exhibit_attended | 3 | 2 | 1 |
| goods_accepted | 1 | 2 | -1 |
| invite_accepted | 9 | 6 | 3 |
| invite_declined | 9 | 6 | 3 |
| invite_missed | 2 | 1 | 1 |
| lesson_taken | 1 | 0 | 1 |
| meeting_arranged | 2 | 2 | 0 |
| meeting_declined | 1 | 2 | -1 |
| meeting_missed | 0 | 1 | -1 |
| persuade_accepted | 1 | 0 | 1 |
| persuade_refused | 5 | 7 | -2 |
| promise_kept | 1 | 0 | 1 |
| ranch_neglected | 3 | 3 | 0 |
| secret_meeting | 2 | 1 | 1 |
| shift_missed | 1 | 1 | 0 |
| shifts_cut | 0 | 1 | -1 |
| shifts_resumed | 0 | 1 | -1 |
| wander | 4 | 2 | 2 |

意图差异（同一天同一人）：
- D1 皮埃尔：规则 `routine`，SDK `mind_the_shop`（早上店里没人，种子和面包还在，先把店守好。）
- D1 谢恩：规则 `dry_out`，SDK `drown_sorrows`（心情差，心里发闷，晚上想去酒馆喝。）
- D1 格斯：规则 `routine`，SDK `keep_bar_lively`（早上店空、存货够，先把场子热起来。）
- D1 佩妮：规则 `keep_to_self`，SDK `find_students`（钱不多，靠教课才体面，今天想找学生。）
- D1 刘易斯：规则 `seek_company`，SDK `meet_marnie`（头一天清静，最想找玛妮私下见一面。）
- D2 皮埃尔：规则 `routine`，SDK `mind_the_shop`（昨天跟格斯去酒馆，货一点没动。今天把门看着。）
- D2 玛妮：规则 `routine`，SDK `sell_eggs`（钱紧了，蛋攒了五只，得拿去换点钱。）
- D2 格斯：规则 `keep_bar_lively`，SDK `look_after_shane`（昨天他没来，我说今天看着。汤还在。）
- D2 克林特：规则 `routine`，SDK `stay_in_forge`（想出去的念头又灭了，炉子还热，人就留在铺里。）
- D2 莉亚：规则 `seek_company`，SDK `sell_carvings`（昨天雕好一件，钱没动，今天得卖出去。）
- D2 佩妮：规则 `routine`，SDK `find_students`（昨天应酬了一天，学生还没着落，今天先把课找着。）
- D3 皮埃尔：规则 `routine`，SDK `court_the_mayor`（守了两天货没动。客人不是守出来的，今天去找镇长。）
- D3 玛妮：规则 `watch_over_shane`，SDK `sell_eggs`（蛋攒到八只，钱更紧，今天得卖出去。）
- D3 格斯：规则 `keep_to_self`，SDK `keep_bar_lively`（昨天场子冷，账也没动。先把店做热，他来了有地方坐。）
- D3 克林特：规则 `routine`，SDK `come_out_of_the_forge`（昨天推了格斯和刘易斯，今天想出去露个面。）
- D3 佩妮：规则 `routine`，SDK `keep_to_self`（昨天被镇长婉拒，脸还热着，今天不想再张罗。）
- D3 刘易斯：规则 `routine`，SDK `patronize_arts`（昨天推了莉亚的展示，今天该捧一捧她的作品。）
- D4 玛妮：规则 `meet_lewis`，SDK `watch_over_shane`（他那晚没喝我还记着，人在跟前，仍不放心。）
- D4 谢恩：规则 `avoid_marnie`，SDK `drown_sorrows`（闷没散，手里有酒，今天还是想喝。）
- D4 格斯：规则 `keep_bar_lively`，SDK `look_after_shane`（账能动了，汤却没动。今天看着他，来了就请他喝。）
- D4 莉亚：规则 `seek_company`，SDK `sell_carvings`（躲了一天什么也没卖。两件还在手里，今天拿去卖。）
- D4 佩妮：规则 `seek_company`，SDK `find_students`（缩了一天，学生仍没有。体面得靠自己找课，今天再试试。）
- D4 刘易斯：规则 `keep_face`，SDK `patronize_arts`（昨天没买成，今天她就在广场，该把木雕捧上。）
- D5 皮埃尔：规则 `keep_to_self`，SDK `court_the_mayor`（守着卖不掉。八个蛋还在，今天去找镇长。）
- D5 玛妮：规则 `watch_over_shane`，SDK `meet_lewis`（好几天没见着他，这事只能私下说。）
- D5 佩妮：规则 `keep_to_self`，SDK `find_students`（昨天话咽回去了，钱还是紧。今天得把找课说出口。）
- D6 皮埃尔：规则 `keep_to_self`，SDK `mind_the_shop`（昨天答应了格斯，蛋还是没动。今天把柜台看着。）
- D6 玛妮：规则 `sell_eggs`，SDK `watch_over_shane`（他宿醉上工，蛋都少了，人在跟前我放不下。）
- D6 谢恩：规则 `dry_out`，SDK `drown_sorrows`（少了一枚蛋，更堵，还是想喝，不想说。）
- D6 格斯：规则 `keep_to_self`，SDK `routine`（门开着就有生意。今天照常营业，话不再说第二遍。）
- D6 克林特：规则 `routine`，SDK `come_out_of_the_forge`（格斯又被我推了一次。今天想出门，别再躲在炉边。）
- D6 莉亚：规则 `routine`，SDK `sell_carvings`（昨天没卖成，手里又有两件，今天拿去卖。）
- D6 佩妮：规则 `routine`，SDK `find_students`（课还是没有，钱也紧。和莉亚不那么慌，找课的话今天想说出来。）
- D7 玛妮：规则 `seek_company`，SDK `sell_eggs`（钱又紧了，蛋有九只，得拿去换成钱。）
- D7 谢恩：规则 `routine`，SDK `dry_out`（连着两晚砸活，今晚想忍一忍，别再少蛋。）
- D7 格斯：规则 `seek_company`，SDK `look_after_shane`（店已经稳了。汤留了这些天，今天他来了就请他喝。）
- D7 克林特：规则 `routine`，SDK `stay_in_forge`（昨天嘴上要出门，刘易斯一邀又推了。今天老实守炉。）
- D7 莉亚：规则 `routine`，SDK `sell_carvings`（还剩一件。昨天镇长买过，今天把这件也卖了。）
- D7 佩妮：规则 `routine`，SDK `keep_to_self`（课酬已经到手。答应格斯却没去，今天不想再张罗。）
合计：相同 17，不同 39。引擎随机流与模型独立；差异应主要来自意图选择及因此改变的分支，而不是模型改写了违约/还款结果。

## 大事记（不含溜达）
- D1 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.31, roll=0.99) ……不接话也行。饭在桌上，别空着。
- D1 morning 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.715, roll=0.419) 嗯。你来的话，我就没那么慌了。
- D1 morning 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.54, roll=0.39) 那就好。进来坐，想喝什么跟我说。
- D1 afternoon 〔meeting_arranged〕刘易斯递了话，约玛妮到杂货店私下见一面，玛妮应了。 (p=0.634, roll=0.021)
- D1 afternoon 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.653, roll=0.34) 来坐。买卖的事先放下，喝一口。
- D1 afternoon 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D1 evening 〔invite_accepted〕格斯邀莉亚去酒馆坐坐，莉亚答应了。 (p=0.67, roll=0.292) 来吧。常客的位子，一直给你留着。
- D1 evening 〔drink_together〕佩妮被格斯拉去酒馆坐了一会儿。
- D1 evening 〔secret_meeting〕刘易斯和玛妮在杂货店私下见了一面。 见到你就好。别让人看见我们一起出来。
- D1 evening 〔drink_together〕皮埃尔被格斯拉去酒馆坐了一会儿。
- D2 morning 〔persuade_accepted〕玛妮劝谢恩今晚别去喝，谢恩答应了今晚不喝。玛妮顺口托格斯晚上留意。 (p=0.25, roll=0.095) 你点头我记下了。格斯，晚上劳你看着。
- D2 morning 〔invite_declined〕莉亚邀刘易斯看她的作品展示，刘易斯婉拒了。 (p=0.767, roll=0.781) 嗯。那我还是自己收着吧。
- D2 afternoon 〔invite_declined〕佩妮邀刘易斯来上一节课，刘易斯婉拒了。 (p=0.657, roll=0.848)
- D2 afternoon 〔invite_declined〕格斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.442, roll=0.65)
- D2 evening 〔invite_missed〕莉亚答应了格斯的邀请，却没有出现。
- D2 evening 〔invite_declined〕刘易斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.38, roll=0.601)
- D2 evening 〔promise_kept〕谢恩答应了玛妮今晚不喝，真的忍住没买。 (p=0.309, roll=0.145)
- D3 afternoon 〔invite_declined〕格斯邀佩妮去酒馆坐坐，佩妮婉拒了。 (p=0.434, roll=0.757)
- D3 afternoon 〔goods_accepted〕玛妮把8个蛋卖给了皮埃尔，换回 320 金。 (p=0.94, roll=0.168)
- D4 morning 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.29, roll=0.485)
- D4 morning 〔invite_accepted〕莉亚邀刘易斯看她的作品展示，刘易斯答应了。 (p=0.764, roll=0.012)
- D4 afternoon 〔invite_declined〕格斯邀莉亚去酒馆坐坐，莉亚婉拒了。 (p=0.667, roll=0.706)
- D4 afternoon 〔exhibit_attended〕刘易斯来看了莉亚的作品，莉亚心里亮了一点。
- D4 evening 〔persuade_refused〕格斯劝谢恩少喝点，谢恩没接话。 (p=0.153, roll=0.444)
- D4 evening 〔art_bought〕格斯买下了莉亚的一件木雕。 (p=0.366, roll=0.055)
- D5 morning 〔invite_accepted〕莉亚邀佩妮看她的作品展示，佩妮答应了。 (p=0.725, roll=0.012)
- D5 morning 〔meeting_declined〕刘易斯想约玛妮私下见面，玛妮这回没答应。 (p=0.657, roll=0.712)
- D5 morning 〔invite_declined〕格斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.442, roll=0.842)
- D5 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.255, roll=0.553)
- D5 afternoon 〔exhibit_attended〕佩妮来看了莉亚的作品，莉亚心里亮了一点。
- D5 evening 〔invite_accepted〕格斯邀皮埃尔去酒馆坐坐，皮埃尔答应了。 (p=0.667, roll=0.304)
- D5 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 1 枚鸡蛋。
- D5 night 〔drinking_streak〕谢恩已经连着3天去喝酒了。
- D6 morning 〔invite_accepted〕佩妮邀莉亚来上一节课，莉亚答应了。 (p=0.689, roll=0.282)
- D6 morning 〔art_bought〕刘易斯买下了莉亚的一件木雕。 (p=0.382, roll=0.172)
- D6 afternoon 〔invite_accepted〕格斯邀佩妮去酒馆坐坐，佩妮答应了。 (p=0.553, roll=0.542)
- D6 afternoon 〔lesson_taken〕莉亚付了课酬，在广场上了佩妮的一堂课。
- D6 evening 〔invite_missed〕佩妮答应了格斯的邀请，却没有出现。
- D6 evening 〔invite_declined〕刘易斯邀克林特去酒馆坐坐，克林特婉拒了。 (p=0.74, roll=0.79)
- D6 evening 〔drink_together〕皮埃尔被格斯拉去酒馆坐了一会儿。
- D6 night 〔ranch_neglected〕谢恩带着宿醉上工，做事心不在焉，少产了 2 枚鸡蛋。
- D6 night 〔drinking_streak〕谢恩已经连着4天去喝酒了。
- D7 morning 〔shift_missed〕谢恩今早没上工（连着喝酒，起不来），牧场这一天少了照料。
- D7 afternoon 〔persuade_refused〕玛妮劝谢恩少喝点，谢恩没接话。 (p=0.35, roll=0.798)
- D7 afternoon 〔invite_declined〕佩妮邀刘易斯来上一节课，刘易斯婉拒了。 (p=0.651, roll=0.922)
- D7 afternoon 〔meeting_arranged〕刘易斯递了话，约玛妮到牧场私下见一面，玛妮应了。 (p=0.647, roll=0.359)
- D7 evening 〔secret_meeting〕刘易斯和玛妮在牧场私下见了一面。
- D7 night 〔ranch_neglected〕谢恩没来上工，少产了 3 枚鸡蛋。
- D7 night 〔drinking_streak〕谢恩已经连着5天去喝酒了。

## 记忆文档体积
- 皮埃尔：memories.md 634B，profile.md 591B，relationships.md 1351B
- 玛妮：memories.md 2350B，profile.md 595B，relationships.md 1404B
- 谢恩：memories.md 1195B，profile.md 490B，relationships.md 1179B
- 格斯：memories.md 1398B，profile.md 555B，relationships.md 1577B
- 克林特：memories.md 1275B，profile.md 534B，relationships.md 1041B
- 莉亚：memories.md 1345B，profile.md 553B，relationships.md 1214B
- 佩妮：memories.md 2385B，profile.md 525B，relationships.md 639B
- 刘易斯：memories.md 2163B，profile.md 516B，relationships.md 1559B
