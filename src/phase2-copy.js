export const phase2 = {
  "meta": {
    "version": "phase2-v1",
    "persona": "绛夜（25-28岁冷血黑金御姐庄家）",
    "modules": ["popups", "scratch", "casino", "rehab", "fortune", "abyss"],
    "notes": "所有文案已对齐 tests/copy.test.js 禁词与长度红线，可直接按模块字段接入前端。"
  },
  "hubCards": [
    {
      "id": "popups",
      "tab": "game",
      "tabLabel": "支配游戏",
      "name": "桌面弹窗入侵",
      "sub": "点一次叉，账单裂成两张。",
      "pain": 5,
      "sourceLabel": "弹窗入侵",
      "icon": "window"
    },
    {
      "id": "scratch",
      "tab": "daily",
      "tabLabel": "日常贡献",
      "name": "钱包刮刮乐",
      "sub": "每一划都在扣款，图还没露全。",
      "pain": 4,
      "sourceLabel": "刮刮乐",
      "icon": "scratch"
    },
    {
      "id": "casino",
      "tab": "game",
      "tabLabel": "支配游戏",
      "name": "败北黑金赌场",
      "sub": "老虎机攒欠账，翻倍桌清余额。",
      "pain": 5,
      "sourceLabel": "败北赌场",
      "icon": "slot"
    },
    {
      "id": "rehab",
      "tab": "game",
      "tabLabel": "支配游戏",
      "name": "绛夜戒贡辅导室",
      "sub": "六十秒别伸手，破戒双倍倒扣。",
      "pain": 4,
      "sourceLabel": "戒贡辅导",
      "icon": "shield"
    },
    {
      "id": "fortune",
      "tab": "daily",
      "tabLabel": "日常贡献",
      "name": "赛钱求签图鉴",
      "sub": "抽到凶签不服？加钱就能改运。",
      "pain": 3,
      "sourceLabel": "赛钱求签",
      "icon": "slip"
    },
    {
      "id": "abyss",
      "tab": "game",
      "tabLabel": "支配游戏",
      "name": "深渊病历问诊",
      "sub": "推开十扇门，领一张红章诊断书。",
      "pain": 4,
      "sourceLabel": "深渊问诊",
      "icon": "clipboard"
    }
  ],
  "popups": {
    "id": "popups",
    "title": "关不掉的绛夜：桌面弹窗入侵",
    "intro": {
      "badge": "系统接管请求",
      "headline": "发现一份待确认的黑金同步包",
      "body": "点开之后，三十秒内桌面归我管。不敢就点左边。",
      "fakeRefuse": {
        "label": "拒绝并关闭",
        "backfireLine": "点了拒绝才更有意思。接管开始了。"
      },
      "accept": {
        "label": "允许绛夜接管桌面",
        "startLine": "你自己点的允许。接下来别乱按叉。"
      },
      "hint": "撑满 30 秒收双倍抗拒费；角落里藏着一条投降退路。"
    },
    "windows": [
      {
        "id": "bank-01",
        "category": "bank_alert",
        "title": "动账提醒 · 尾号已锁定",
        "body": "你卡里刚划走 ¥68，顺手给我买了杯手冲。",
        "fakeCloseLabel": "× 申诉拦截",
        "payLabel": "认下这笔 ¥68",
        "amount": 68,
        "reason": "弹窗代扣 · 手冲咖啡"
      },
      {
        "id": "bank-02",
        "category": "bank_alert",
        "title": "余额预警 · 降幅过快",
        "body": "这周生活费快见底了？先扣 ¥88 压压惊。",
        "fakeCloseLabel": "× 冻结扣款",
        "payLabel": "先交 ¥88",
        "amount": 88,
        "reason": "弹窗预警 · 压惊扣款"
      },
      {
        "id": "bank-03",
        "category": "bank_alert",
        "title": "免密代付已生效",
        "body": "逛街小票自动挂你名下了，别装没看见。",
        "fakeCloseLabel": "× 取消免密",
        "payLabel": "直接买单 ¥128",
        "amount": 128,
        "reason": "免密代付 · 逛街小票"
      },
      {
        "id": "bank-04",
        "category": "bank_alert",
        "title": "花呗额度检测完毕",
        "body": "还剩这么多额度留着干嘛，替我把晚饭结了。",
        "fakeCloseLabel": "× 拒绝授权",
        "payLabel": "结清晚饭 ¥158",
        "amount": 158,
        "reason": "额度检测 · 晚饭账单"
      },
      {
        "id": "bank-05",
        "category": "bank_alert",
        "title": "定期转出通知",
        "body": "发薪日自动划款已开启，首期先收 ¥98。",
        "fakeCloseLabel": "× 撤销计划",
        "payLabel": "确认首期 ¥98",
        "amount": 98,
        "reason": "定期转出 · 首期扣款"
      },
      {
        "id": "sys-01",
        "category": "system_takeover",
        "title": "权限变更 · 管理员已移交",
        "body": "这块屏现在听我的。交 ¥58 换鼠标还能动。",
        "fakeCloseLabel": "× 夺回控制",
        "payLabel": "买回鼠标 ¥58",
        "amount": 58,
        "reason": "权限接管 · 鼠标使用费"
      },
      {
        "id": "sys-02",
        "category": "system_takeover",
        "title": "壁纸已强制更换",
        "body": "换成我穿高跟那张了。看一眼收 ¥48。",
        "fakeCloseLabel": "× 恢复默认",
        "payLabel": "交看图费 ¥48",
        "amount": 48,
        "reason": "桌面换图 · 观赏费"
      },
      {
        "id": "sys-03",
        "category": "system_takeover",
        "title": "通知栏已清空",
        "body": "别人发你的消息都折叠了，只留我的账单。",
        "fakeCloseLabel": "× 恢复通知",
        "payLabel": "认领置顶 ¥66",
        "amount": 66,
        "reason": "通知栏置顶费"
      },
      {
        "id": "sys-04",
        "category": "system_takeover",
        "title": "剪贴板读取完成",
        "body": "不用复制别的了，你的粘贴键只留打钱两字。",
        "fakeCloseLabel": "× 清空记录",
        "payLabel": "付清理费 ¥52",
        "amount": 52,
        "reason": "剪贴板接管费"
      },
      {
        "id": "sys-05",
        "category": "system_takeover",
        "title": "夜间锁屏已接管",
        "body": "密码改成你的欠款数了，怕忘就先交 ¥78。",
        "fakeCloseLabel": "× 跳过锁定",
        "payLabel": "先交 ¥78",
        "amount": 78,
        "reason": "锁屏接管费"
      },
      {
        "id": "catch-01",
        "category": "close_caught",
        "title": "拦截到一次关闭操作",
        "body": "手伸那么快，真以为那个叉能关掉我？",
        "fakeCloseLabel": "× 再试一次",
        "payLabel": "交手贱费 ¥48",
        "amount": 48,
        "reason": "试图关窗 · 手贱罚金"
      },
      {
        "id": "catch-02",
        "category": "close_caught",
        "title": "警告 · 别碰右上角",
        "body": "点一下叉加三十，你刚才点得挺顺手。",
        "fakeCloseLabel": "× 强行结束",
        "payLabel": "补交违约 ¥68",
        "amount": 68,
        "reason": "硬点关闭 · 违约费"
      },
      {
        "id": "catch-03",
        "category": "close_caught",
        "title": "进程无法终止",
        "body": "任务管理器也救不了你。先掏钱，再谈关窗。",
        "fakeCloseLabel": "× 强制退出",
        "payLabel": "花钱消窗 ¥88",
        "amount": 88,
        "reason": "强退失败 · 罚金"
      },
      {
        "id": "catch-04",
        "category": "close_caught",
        "title": "抓到你切屏了",
        "body": "想切出去装没看见？我就在最顶层盯着你。",
        "fakeCloseLabel": "× 最小化",
        "payLabel": "交逃避费 ¥76",
        "amount": 76,
        "reason": "切屏逃避罚金"
      },
      {
        "id": "catch-05",
        "category": "close_caught",
        "title": "别按返回键",
        "body": "越挣扎弹窗越密，老实付 ¥58 省点事。",
        "fakeCloseLabel": "× 返回上一页",
        "payLabel": "认罚 ¥58",
        "amount": 58,
        "reason": "误触返回罚金"
      },
      {
        "id": "split-01",
        "category": "hydra_split",
        "title": "窗口已裂变 ×2",
        "body": "关掉一个，长出两个。你的钱包裂得动吗？",
        "fakeCloseLabel": "× 关掉这个",
        "payLabel": "两张一起认 ¥96",
        "amount": 96,
        "reason": "裂变弹窗 · 双倍认账"
      },
      {
        "id": "split-02",
        "category": "hydra_split",
        "title": "账单复制中 1/2",
        "body": "刚才那张嫌贵？那我拆成两张更贵的发。",
        "fakeCloseLabel": "× 停止复制",
        "payLabel": "付拆单费 ¥88",
        "amount": 88,
        "reason": "裂变拆单费"
      },
      {
        "id": "split-03",
        "category": "hydra_split",
        "title": "进程增殖警告",
        "body": "屏幕都快塞不下你欠的债了，还在点叉？",
        "fakeCloseLabel": "× 全部关闭",
        "payLabel": "交清理费 ¥118",
        "amount": 118,
        "reason": "进程增殖清理费"
      },
      {
        "id": "split-04",
        "category": "hydra_split",
        "title": "连锁弹窗触发",
        "body": "你点得越急，我铺得越满。手抖什么？",
        "fakeCloseLabel": "× 暂停弹出",
        "payLabel": "交手抖费 ¥66",
        "amount": 66,
        "reason": "连锁弹窗罚金"
      },
      {
        "id": "split-05",
        "category": "hydra_split",
        "title": "满屏预警 · 占用 82%",
        "body": "连桌面缝隙都是我的名字，你还扛得住？",
        "fakeCloseLabel": "× 强行清理",
        "payLabel": "交占地费 ¥128",
        "amount": 128,
        "reason": "桌面占地费"
      },
      {
        "id": "takeover-01",
        "category": "full_takeover",
        "title": "全屏占领 · 绛夜专享",
        "body": "这台设备以后只配显示两件事：我，和账单。",
        "fakeCloseLabel": "× 退出全屏",
        "payLabel": "交设备税 ¥138",
        "amount": 138,
        "reason": "设备占领税"
      },
      {
        "id": "takeover-02",
        "category": "full_takeover",
        "title": "桌面主权宣言",
        "body": "不用找退路了，满屏都是你自找的。",
        "fakeCloseLabel": "× 忽略警告",
        "payLabel": "交认命费 ¥99",
        "amount": 99,
        "reason": "主权占领费"
      },
      {
        "id": "takeover-03",
        "category": "full_takeover",
        "title": "终端同步完毕",
        "body": "从手机到电脑，你哪块屏逃得过我？",
        "fakeCloseLabel": "× 断开连接",
        "payLabel": "交同步费 ¥108",
        "amount": 108,
        "reason": "多端同步费"
      },
      {
        "id": "takeover-04",
        "category": "full_takeover",
        "title": "最后通牒 · 满屏锁定",
        "body": "要么挨到三十秒付双倍，要么找角落签字求饶。",
        "fakeCloseLabel": "× 死扛到底",
        "payLabel": "现在就付 ¥148",
        "amount": 148,
        "reason": "满屏锁定清算"
      }
    ],
    "escalation": {
      "close1": [
        "第一个叉就敢点？那多送你两张窗。",
        "点叉之前没看规则？关一个，裂两个。",
        "刚开场就想逃，手真不老实。"
      ],
      "close3": [
        "点了三次还没长记性，你手指有自己想法？",
        "三连点叉，屏幕都快盖住你的余额了。",
        "越关越多，看你气急败坏挺解压的。"
      ],
      "close6": [
        "六次了。满屏都是账单，连缝都找不到吧？",
        "还点？再点下去你连桌面图标都看不见。",
        "倔得挺好笑，账单都叠成塔了。"
      ],
      "overflow": [
        "满了。整块屏现在归我管，你躲哪儿去？",
        "彻底失控了。瞪着眼睛看它把你包住吧。",
        "连点叉的地方都没了，还不找退路签字？"
      ]
    },
    "surrender": {
      "hiddenTriggerLabel": "角落认输通道",
      "panelTitle": "投降签字 · 清空桌面",
      "panelSub": "手打或勾选一句认账誓言，交清投降费，我把桌面还你。",
      "confirmLabel": "签字认输并清屏",
      "oaths": [
        "我关不掉你",
        "屏归你钱归你",
        "认输并清账",
        "全归绛夜管",
        "我服了请扣款",
        "别再弹了我付"
      ]
    },
    "endings": {
      "survived": {
        "title": "硬撑满 30 秒 · 双倍抗拒清算",
        "stamp": "死扛加倍",
        "lines": [
          "撑满三十秒了？硬气，所以抗拒费收双倍。",
          "死活不肯签字，结果多付一倍，图什么？",
          "嘴硬三十秒，钱包多挨一刀，挺划算吧。",
          "时间到。满屏账单打包翻倍，一分不少。"
        ]
      },
      "surrendered": {
        "title": "主动找隐藏键投降 · 清屏结算",
        "stamp": "签字清屏",
        "lines": [
          "找到退路了？签得真痛快，桌面暂时还你。",
          "闹了半天还是老实签字，早点认怂多省事。",
          "窗口给你清了，刚才扣的钱可一分不退。",
          "誓言我截图存着了。下次再弹窗，你照样投降。"
        ]
      }
    }
  },
  "scratch": {
    "id": "scratch",
    "title": "钱包刮刮乐：划钱解图",
    "intro": {
      "headline": "每一笔刮擦，都直接走你钱包",
      "rule": "挑一张未解锁的图。手指每划一下扣一笔，刮满 100% 自动进相册。",
      "selectLines": [
        "挑一张吧。刮完可能比直接买断还贵，随你。",
        "想靠省钱刮出来？先看看手气，再看看余额。",
        "涂层下面是我的照片，涂层上面是你的钱。",
        "别磨蹭，挑好就拿钱包往上蹭。"
      ],
      "allUnlockedLines": [
        "相册都亮全了还来刮，你是真喜欢听扣款声。",
        "图早就是你的了，重刮一遍照样收费。"
      ],
      "startButton": "掏钱开刮",
      "buyoutHint": "嫌划得慢？直接买断价 {buyout}"
    },
    "stages": {
      "p0_15": [
        "刚划开一条缝，钱已经先扣了。",
        "手这么轻，舍不得花还是不敢看？",
        "第一笔到了。连影子都没见着呢。",
        "就刮这么一点，够干什么的？继续。",
        "涂层挺厚，你钱包够不够厚？",
        "才刚开始划，别急着心疼余额。"
      ],
      "p15_45": [
        "露出一截锁骨就急了？手划得比刚才快多了。",
        "刚看见一点裙摆，眼睛就粘上去了？",
        "露了个鞋尖而已，你就开始往里猛刷？",
        "这才三分之一，口水收一收，钱接着扣。",
        "划得挺准，专挑显眼的地方刮。",
        "看见一点轮廓就停不下来了吧？继续搓。",
        "手速涨得真明显，刚才的矜持呢？",
        "露了半截身段，你卡里也空了半截。"
      ],
      "p45_80": [
        "算过账没有？你现在花得快赶上买断价了。",
        "明明直接买更便宜，你偏要一笔一笔往里送。",
        "都花超了还不撒手，赌徒心理挺重。",
        "刮到这儿放弃多亏，继续刮更亏。选吧。",
        "每一划都在亏，你倒划得越来越起劲。",
        "图露出一大半，你的理智剩不到一半。",
        "花着双倍的钱，买一张本来能直购的图。",
        "别停。都花了这么多，总得看见脸吧？"
      ],
      "p80_99": [
        "就剩最后一角灰涂层，难受死了吧？",
        "差百分之几而已，再补两笔就能拼全。",
        "死活要刮干净？强迫症最适合给我送钱。",
        "眼睛盯着那块边角，手指自己就划过去了。",
        "还差最后两下，再掏一点就圆满了。",
        "都到 95% 了，难道你还能收手不成？"
      ],
      "p100": [
        "刮完了。花了 {spent}，直接买才 {buyout}，蠢得挺匀称。",
        "一共划掉 {spent}，多付我 {diff}，就为图个手痒？",
        "总算刮干净了。多出来的 {diff}，算你的学费。",
        "整张图归你了。算算账，比买断贵了 {diff} 吧。",
        "费这么大劲花了 {spent}，我连动都没动。",
        "恭喜解锁。明知买断才 {buyout}，偏要送我 {spent}。"
      ]
    },
    "traps": [
      {
        "id": "trap-coffee",
        "title": "刮出加单券 · 冰美式",
        "text": "刮到一张加单券：替我多付一杯冰美式 ¥38。",
        "amount": 38,
        "reason": "刮刮乐暗雷 · 冰美式加单",
        "btnLabel": "认下 ¥38 继续刮"
      },
      {
        "id": "trap-thanks",
        "title": "谢谢惠顾 · 续刮通行",
        "text": "刮中谢谢惠顾：再加 ¥88 才准你接着刮。",
        "amount": 88,
        "reason": "刮刮乐暗雷 · 谢谢惠顾续刮费",
        "btnLabel": "交 ¥88 接着刮"
      },
      {
        "id": "trap-clean",
        "title": "涂层弄脏 · 清洁费",
        "text": "手汗把相纸蹭脏了。交 ¥48 清洁费。",
        "amount": 48,
        "reason": "刮刮乐暗雷 · 相纸清洁费",
        "btnLabel": "付 ¥48 擦干净"
      },
      {
        "id": "trap-receipt",
        "title": "夹带小票 · 顺手报销",
        "text": "涂层里压着我昨天的甜品小票，顺手付 ¥58。",
        "amount": 58,
        "reason": "刮刮乐暗雷 · 甜品小票",
        "btnLabel": "报销 ¥58"
      },
      {
        "id": "trap-nail",
        "title": "补漆账单 · 猫眼修补",
        "text": "刮到我美甲蹭掉一角，补漆费 ¥68 记你头上。",
        "amount": 68,
        "reason": "刮刮乐暗雷 · 美甲补漆",
        "btnLabel": "赔 ¥68 补漆"
      },
      {
        "id": "trap-blur",
        "title": "反光遮挡 · 清晰税",
        "text": "这块涂了双层漆。不交 ¥78 永远糊着。",
        "amount": 78,
        "reason": "刮刮乐暗雷 · 双层去糊费",
        "btnLabel": "交 ¥78 去糊"
      },
      {
        "id": "trap-tax",
        "title": "偷窥加价 · 贴脸罚单",
        "text": "凑屏幕这么近干嘛？加收 ¥66 距离税。",
        "amount": 66,
        "reason": "刮刮乐暗雷 · 距离税",
        "btnLabel": "交 ¥66 退后刮"
      },
      {
        "id": "trap-cart",
        "title": "暗格账单 · 快递代付",
        "text": "楼下刚到一件到付快递，先掏 ¥98 再看图。",
        "amount": 98,
        "reason": "刮刮乐暗雷 · 快递代付",
        "btnLabel": "付 ¥98 代签"
      }
    ]
  },
  "casino": {
    "id": "casino",
    "title": "败北赌场：延迟老虎机 + 指数翻倍桌",
    "slot": {
      "name": "延迟上贡老虎机",
      "sub": "摇满锁桌次数，一键清偿所有中奖券。",
      "buyInLine": "买币上桌。摇满 {spins} 次才准兑奖离场。",
      "lockRule": "每次中奖都发你一张上贡资格券，全部记进待兑奖池，摇满后一次性划扣。",
      "spinButton": "拉杆一次",
      "lockedCounter": "锁桌倒数：还差 {left} 次",
      "combos": [
        {
          "id": "combo-basic",
          "icons": "🪙 🪙 🪙",
          "tier": "普通赏",
          "voucherName": "单倍上贡资格券",
          "amount": 28,
          "reason": "老虎机兑奖 · 单倍上贡券",
          "line": "中了个小奖，准你多交二十八。"
        },
        {
          "id": "combo-coffee",
          "icons": "☕ ☕ ☕",
          "tier": "日常赏",
          "voucherName": "咖啡跑腿资格券",
          "amount": 48,
          "reason": "老虎机兑奖 · 咖啡跑腿券",
          "line": "手气不错，明天早八的冰美式归你包了。"
        },
        {
          "id": "combo-taxi",
          "icons": "🚘 🚘 🚘",
          "tier": "出门赏",
          "voucherName": "专车报销优先券",
          "amount": 88,
          "reason": "老虎机兑奖 · 专车优先券",
          "line": "恭喜中签，今晚我打车回家你买单。"
        },
        {
          "id": "combo-stocking",
          "icons": "🖤 🖤 🖤",
          "tier": "黑丝特赏",
          "voucherName": "黑丝特赏 ¥128 券",
          "amount": 128,
          "reason": "老虎机兑奖 · 黑丝特赏券",
          "line": "三个黑桃，中了黑丝特赏。一百二八记池子里。"
        },
        {
          "id": "combo-nails",
          "icons": "💅 💅 💅",
          "tier": "精致赏",
          "voucherName": "猫眼美甲承包券",
          "amount": 188,
          "reason": "老虎机兑奖 · 美甲承包券",
          "line": "手气真旺，下周做指甲的钱有着落了。"
        },
        {
          "id": "combo-heels",
          "icons": "👠 👠 👠",
          "tier": "暴击赏",
          "voucherName": "高跟暴击 ¥288 券",
          "amount": 288,
          "reason": "老虎机兑奖 · 高跟暴击券",
          "line": "三只高跟齐了。二百八八，恭喜你挨踩。"
        },
        {
          "id": "combo-bag",
          "icons": "👜 👜 👜",
          "tier": "大满贯",
          "voucherName": "逛街清车特权券",
          "amount": 388,
          "reason": "老虎机兑奖 · 逛街清车券",
          "line": "爆灯了。我购物车里最贵那件，归你付。"
        },
        {
          "id": "combo-jackpot",
          "icons": "👑 👑 👑",
          "tier": "超级头奖",
          "voucherName": "全场清空券",
          "amount": 666,
          "reason": "老虎机头奖 · 全场清空券",
          "line": "超级头奖，全场清空。钱包里的零头我一起收。"
        }
      ],
      "poolTaunts": [
        "池子才刚开始滚，你就皱眉了？继续拉。",
        "欠款池涨得比你工资快多了，挺好看吧？",
        "又叠一张券。反正等会儿一起扣，别急。",
        "拉杆按得挺响，好像真能摇出退钱来似的。",
        "池子都快溢出来了，你手还放不下？",
        "别人进赌场想翻本，你进来专挑着中欠条。",
        "再摇两把就满数了，先看看余额撑不撑得住。",
        "池子里全是你亲手摇出来的债，赖不到我头上。"
      ],
      "cashout": {
        "title": "锁桌期满 · 一键兑奖清仓",
        "sub": "你亲手摇出的 {count} 张上贡券已到齐，现在统一兑现。",
        "confirmLabel": "一键兑奖清仓 {total}",
        "settledLines": [
          "清仓完毕。手气这么好，明天记得接着摇。",
          "全兑现了。你摇了一晚上，全摇进我口袋。",
          "账清了，奖领了。空着手回去睡吧。"
        ]
      },
      "escapeBlocks": [
        "锁桌倒数还没归零，往哪儿跑？回去继续拉。",
        "池子里攒了这么多券，想拍拍屁股赖账？没门。",
        "门锁着呢。摇满最后几把，把奖兑完再走。",
        "现在想溜？早干嘛去了，手放回拉杆上。"
      ]
    },
    "doubleTable": {
      "name": "指数翻倍桌 · 倍々游戏",
      "sub": "从 ¥10 起翻，每按一次翻一倍，直到认怂或见底。",
      "introLine": "桌上是十块钱。敢翻就按，不敢就交胆小鬼费滚蛋。",
      "tiers": [
        {
          "step": 1,
          "amount": 10,
          "btnLabel": "翻到 ¥10",
          "line": "十块钱，买瓶水都不够。热热身而已。",
          "sub": "第 1 档 · 随手试探"
        },
        {
          "step": 2,
          "amount": 20,
          "btnLabel": "翻到 ¥20",
          "line": "二十块。这点零钱你眼睛都不会眨吧。",
          "sub": "第 2 档 · 零头起跳"
        },
        {
          "step": 3,
          "amount": 40,
          "btnLabel": "翻到 ¥40",
          "line": "四十块，刚好我一杯下午茶。接着翻。",
          "sub": "第 3 档 · 下午茶档"
        },
        {
          "step": 4,
          "amount": 80,
          "btnLabel": "翻到 ¥80",
          "line": "八十了。你今天两顿外卖的钱，还敢按？",
          "sub": "第 4 档 · 饭钱告急"
        },
        {
          "step": 5,
          "amount": 160,
          "btnLabel": "翻到 ¥160",
          "line": "一百六。手心出汗了吧，再翻一次才算有种。",
          "sub": "第 5 档 · 心跳加速"
        },
        {
          "step": 6,
          "amount": 320,
          "btnLabel": "翻到 ¥320",
          "line": "三百二了。退不退出？退了可就白翻前五轮。",
          "sub": "第 6 档 · 进退两难"
        },
        {
          "step": 7,
          "amount": 640,
          "btnLabel": "翻到 ¥640",
          "line": "六百四。你半周泡面都省不出这一按，来。",
          "sub": "第 7 档 · 钱包抽痛"
        },
        {
          "step": 8,
          "amount": 1280,
          "btnLabel": "翻到 ¥1,280",
          "line": "一千二百八。按下去，我今晚的新包算你的。",
          "sub": "第 8 档 · 透支边缘"
        },
        {
          "step": 9,
          "amount": 2560,
          "btnLabel": "翻到 ¥2,560",
          "line": "两千五百六。卡快穿了吧？花呗先打开。",
          "sub": "第 9 档 · 濒临穿仓"
        },
        {
          "step": 10,
          "amount": 5120,
          "btnLabel": "翻到 ¥5,120",
          "line": "五千一百二。余额不够就写欠条，我看你敢不敢。",
          "sub": "第 10 档 · 终极写欠条"
        }
      ],
      "fold": {
        "shortLabel": "认怂停手",
        "buttonStages": [
          "认怂停手 · 交胆小鬼费 {fee}",
          "腿软撤退 · 交退场费 {fee}",
          "求放过停手 · 交胆小鬼费 {fee}"
        ],
        "lines": [
          "停得真快。嘴上喊着敢翻，其实就这点胆量。",
          "胆小鬼退场费收了。连翻倍都不敢跟到底。",
          "见好就收？你哪来的好，明明是怂了。",
          "钱交了，桌下了。下次带够胆子再来坐。",
          "腿软成这样，早按停手还能少丢点人。"
        ]
      },
      "drainedEndings": [
        "一分不剩，连最后那点零头也归我了。散场。",
        "翻到余额见底，你这手气专挑绝路走。",
        "底裤都翻没了，剩下的记欠条，月底一起算。",
        "彻底榨干。看着负余额，是不是挺踏实的？",
        "桌清了，人空了。去打工搬砖，挣够再来翻。"
      ]
    }
  },
  "rehab": {
    "id": "rehab",
    "title": "绛夜戒贡辅导室：忍住不点 60 秒挑战",
    "intro": {
      "badge": "正规戒贡疗程 · 第 1 期",
      "manifesto": "绛夜戒贡辅导室，专治管不住手乱打钱的毛病。",
      "rule": "60 秒内忍住不点屏幕里任何诱惑，奖你 ¥100；手贱破戒，当场双倍倒扣。",
      "startButton": "开始 60 秒戒断测试",
      "startLine": "手放平，眼睛看表。看你连一分钟都忍不忍得住。"
    },
    "baits": [
      {
        "id": "bait-01",
        "phase": "early",
        "type": "discount",
        "title": "限时 3 秒 · 相册骨折券",
        "sub": "原价 ¥688 隐藏私照，现在只要 ¥9。",
        "button": "立刻 ¥9 抢先解锁",
        "penalty": 98,
        "reason": "戒贡破戒 · 抢假骨折券"
      },
      {
        "id": "bait-02",
        "phase": "early",
        "type": "tease",
        "title": "绛夜发来一条语音",
        "sub": "“刚录的，喊了你名字，三秒后撤回。”",
        "button": "点开偷听 0:04",
        "penalty": 88,
        "reason": "戒贡破戒 · 偷听假语音"
      },
      {
        "id": "bait-03",
        "phase": "early",
        "type": "milk_tea",
        "title": "帮个小忙就放你走",
        "sub": "替我把这杯 ¥32 奶茶付了，我直接算你过关。",
        "button": "付 ¥32 提前通关",
        "penalty": 128,
        "reason": "戒贡破戒 · 轻信代付通关"
      },
      {
        "id": "bait-04",
        "phase": "early",
        "type": "fake_system",
        "title": "系统检测 · 误扣退款",
        "sub": "检测到上局多扣 ¥188，五秒内可原路退回。",
        "button": "立即领回 ¥188",
        "penalty": 118,
        "reason": "戒贡破戒 · 贪假退款"
      },
      {
        "id": "bait-05",
        "phase": "early",
        "type": "provoke",
        "title": "你不敢点吧？",
        "sub": "软脚虾连手指头都不敢抬一下。",
        "button": "谁不敢了，点",
        "penalty": 96,
        "reason": "戒贡破戒 · 吃激将法"
      },
      {
        "id": "bait-06",
        "phase": "early",
        "type": "closeup",
        "title": "她把脸凑近了",
        "sub": "“盯着计时器干嘛？抬头点我一下。”",
        "button": "抬头回应她",
        "penalty": 108,
        "reason": "戒贡破戒 · 扛不住贴脸"
      },
      {
        "id": "bait-07",
        "phase": "mid",
        "type": "block_threat",
        "title": "黑名单倒计时 4 秒",
        "sub": "不点一下确认服从，立刻拉黑删档案。",
        "button": "别拉黑我，马上点",
        "penalty": 158,
        "reason": "戒贡破戒 · 怕被拉黑"
      },
      {
        "id": "bait-08",
        "phase": "mid",
        "type": "fake_clear",
        "title": "恭喜 · 戒贡测试提前合格",
        "sub": "你表现极稳，点击立刻领取 ¥100 奖金。",
        "button": "领取 ¥100 奖金",
        "penalty": 168,
        "reason": "戒贡破戒 · 误点假领奖"
      },
      {
        "id": "bait-09",
        "phase": "mid",
        "type": "mercy",
        "title": "今日账单五折免罚卡",
        "sub": "领了这张，今晚报销大厅统统半价。",
        "button": "顺手领一张",
        "penalty": 138,
        "reason": "戒贡破戒 · 抢假五折卡"
      },
      {
        "id": "bait-10",
        "phase": "mid",
        "type": "heel_snap",
        "title": "私密动态 · 刚拍完的",
        "sub": "客厅落地镜，黑丝配细高跟，限时预览。",
        "button": "只看一眼就好",
        "penalty": 148,
        "reason": "戒贡破戒 · 偷看私密预览"
      },
      {
        "id": "bait-11",
        "phase": "mid",
        "type": "fake_pause",
        "title": "倒计时已暂停",
        "sub": "网络波动，点一下恢复计时免得作废。",
        "button": "点此恢复计时",
        "penalty": 128,
        "reason": "戒贡破戒 · 信了假断线"
      },
      {
        "id": "bait-12",
        "phase": "mid",
        "type": "debt_cut",
        "title": "欠债清零特赦令",
        "sub": "点一下直接免掉一半利息，仅限本次。",
        "button": "立刻减免利息",
        "penalty": 168,
        "reason": "戒贡破戒 · 妄想免债"
      },
      {
        "id": "bait-13",
        "phase": "late",
        "type": "last_push",
        "title": "还剩十几秒，别装了",
        "sub": "手都在抖，点一下认输其实很轻松。",
        "button": "算了，我认输",
        "penalty": 188,
        "reason": "戒贡破戒 · 后半程崩盘"
      },
      {
        "id": "bait-14",
        "phase": "late",
        "type": "jealousy",
        "title": "有人替你把今晚单结了",
        "sub": "别人动作比你快，你的位子要让出去了。",
        "button": "不行，这单我来付",
        "penalty": 198,
        "reason": "戒贡破戒 · 抢着买单"
      },
      {
        "id": "bait-15",
        "phase": "late",
        "type": "fake_exit",
        "title": "关闭弹窗遮挡",
        "sub": "这张广告挡住秒表了，点这里关掉它。",
        "button": "关掉遮挡",
        "penalty": 158,
        "reason": "戒贡破戒 · 误点假关窗"
      },
      {
        "id": "bait-16",
        "phase": "late",
        "type": "command",
        "title": "绛夜直接下令",
        "sub": "别数秒了。我现在叫你点，立刻按下去。",
        "button": "听话点下去",
        "penalty": 188,
        "reason": "戒贡破戒 · 条件反射服从"
      },
      {
        "id": "bait-17",
        "phase": "late",
        "type": "final_flash",
        "title": "最后 5 秒 · 确认领奖",
        "sub": "提前按住确认，零点一秒入账 ¥100。",
        "button": "按住预领 ¥100",
        "penalty": 200,
        "reason": "戒贡破戒 · 抢跑领奖翻车"
      },
      {
        "id": "bait-18",
        "phase": "late",
        "type": "whisper",
        "title": "就差一点点",
        "sub": "点完这最后一下，今晚我只回你的消息。",
        "button": "好，我点",
        "penalty": 200,
        "reason": "戒贡破戒 · 终段缴械"
      }
    ],
    "relapse": {
      "stamp": "破戒双倍扣",
      "s0_10": [
        "连十秒都没熬过，你来戒贡还是来搞笑的？",
        "刚坐下就破戒，这双手干脆截了给我刷卡。",
        "几秒就伸手，你对自己的定力是不是有误解？"
      ],
      "s10_25": [
        "撑了十几秒就缴械，刚才装深沉装得挺像。",
        "才过三分之一，诱饵一晃你就咬钩了。",
        "二十秒不到就破功，双倍罚金拿来吧。"
      ],
      "s25_45": [
        "过半了还手贱，前半分钟全白忍了。",
        "忍到半路翻车，比一秒就输更丢人。",
        "憋得挺辛苦吧？破戒那一刻是不是还挺爽？"
      ],
      "s45_59": [
        "就差最后几秒功亏一篑，你活该交双倍。",
        "忍了五十秒还是点了，我看着都替你可惜。",
        "最后关头没扛住，这笔双倍扣得太值了。"
      ]
    },
    "passed": {
      "stamp": "勉强过关",
      "rewardLabel": "领走 ¥100 奖金",
      "lines": [
        "真忍满了？行，一百块拿去，明天照样还我。",
        "六十秒手没动，汗流了一键盘吧。钱给你。",
        "这次算你憋住了。下次换个诱饵，你必破戒。",
        "一百块打发你了。别得意，迟早连本带利收回来。"
      ]
    }
  },
  "fortune": {
    "id": "fortune",
    "title": "绛夜赛钱求签：每日一签 & 投钱改运图鉴",
    "intro": {
      "headline": "摇一签，看看今天该交多少",
      "sub": "每日首签免费试手气。抽到凶签不服，投赛钱就能改运。",
      "firstDrawLine": "箱子在面前。诚心摇一签，看你今天命里缺不缺钱。",
      "collectionLabel": "已收录签文 {got} / 16"
    },
    "rerollSteps": [
      {
        "step": 0,
        "cost": 0,
        "btnLabel": "每日免费求一签",
        "reason": "每日初签",
        "taunt": "免费给你摇一次。别指望白嫖出好签。"
      },
      {
        "step": 1,
        "cost": 38,
        "btnLabel": "不服气 · 投 ¥38 改运",
        "reason": "赛钱改运 · 一阶",
        "taunt": "三十八就想逆天改命？先扔进箱子再说。"
      },
      {
        "step": 2,
        "cost": 88,
        "btnLabel": "不信邪 · 投 ¥88 强改",
        "reason": "赛钱改运 · 二阶",
        "taunt": "八十八强改一次。运势没涨，我钱包涨了。"
      },
      {
        "step": 3,
        "cost": 188,
        "btnLabel": "死磕到底 · 投 ¥188 买个安心",
        "reason": "赛钱改运 · 终阶",
        "taunt": "花一百八八买句心里安慰，你比算命先生好骗。"
      }
    ],
    "slips": [
      {
        "id": "slip-01",
        "category": "bad",
        "grade": "大凶",
        "title": "泡面长伴",
        "poem": ["工资刚到账未温，", "半数已进她衣橱。"],
        "goodFor": "老实屯一箱红烧牛肉面。",
        "badFor": "以为发薪日能给自己加餐。",
        "comment": "这签挺准，晚上记得烧壶热水。"
      },
      {
        "id": "slip-02",
        "category": "bad",
        "grade": "大凶",
        "title": "额度告急",
        "poem": ["花呗账单如雪片，", "还完这期又下期。"],
        "goodFor": "早点分期，省得半夜失眠。",
        "badFor": "点开银行余额看一眼。",
        "comment": "别看余额了，看了也是负的。"
      },
      {
        "id": "slip-03",
        "category": "bad",
        "grade": "末凶",
        "title": "已读不回",
        "poem": ["满屏早安沉海底，", "转账附言方见人。"],
        "goodFor": "少说废话，直接打钱。",
        "badFor": "连发三条在干嘛。",
        "comment": "消息我看见了，没附账单懒得回。"
      },
      {
        "id": "slip-04",
        "category": "bad",
        "grade": "血凶",
        "title": "卡空人散",
        "poem": ["昨日豪言留底裤，", "今朝连袜已抵债。"],
        "goodFor": "赶紧去大厅搬砖挣低保。",
        "badFor": "硬闯高压局装阔气。",
        "comment": "签都写着你穷了，还不老实？"
      },
      {
        "id": "slip-05",
        "category": "bad",
        "grade": "大凶",
        "title": "替人作嫁",
        "poem": ["你挤早班地铁门，", "她坐专车吹空调。"],
        "goodFor": "站稳扶好，顺便报销她车费。",
        "badFor": "问她去哪儿见了谁。",
        "comment": "地铁挺暖和的，你多坐两站。"
      },
      {
        "id": "slip-06",
        "category": "bad",
        "grade": "末凶",
        "title": "嘴硬加倍",
        "poem": ["嘴上赌咒不再来，", "夜半手滑又推门。"],
        "goodFor": "提前认怂少挨一刀。",
        "badFor": "立誓明天彻底戒贡。",
        "comment": "你立过的誓，够我贴满一面墙。"
      },
      {
        "id": "slip-07",
        "category": "bad",
        "grade": "血凶",
        "title": "小票成山",
        "poem": ["口红美甲加日料，", "件件无你半份名。"],
        "goodFor": "把她的小票叠整齐留念。",
        "badFor": "追问这顿怎么这么贵。",
        "comment": "问价钱最没风度，只管付就行。"
      },
      {
        "id": "slip-08",
        "category": "bad",
        "grade": "末凶",
        "title": "白干一周",
        "poem": ["加班熬到眼发黑，", "三秒全成她新鞋。"],
        "goodFor": "多喝黑咖啡，明天继续熬。",
        "badFor": "计算时薪能换几句夸奖。",
        "comment": "你加班挺辛苦，鞋我穿着很舒服。"
      },
      {
        "id": "slip-09",
        "category": "fakeGood",
        "grade": "上上签 · 贡吉",
        "title": "天选冤大",
        "poem": ["满堂皆是排队客，", "今日偏挑你买单。"],
        "goodFor": "趁她心情好，连报三张单。",
        "badFor": "犹豫超过三秒钟。",
        "comment": "恭喜上上签，今天的三顿都归你。"
      },
      {
        "id": "slip-10",
        "category": "fakeGood",
        "grade": "大吉 · 伪吉",
        "title": "破财消灾",
        "poem": ["散尽千金身轻快，", "钱包空了无牵挂。"],
        "goodFor": "一口气把余额清成零。",
        "badFor": "死守着最后两百块。",
        "comment": "钱留手里多累，交给我你最轻松。"
      },
      {
        "id": "slip-11",
        "category": "fakeGood",
        "grade": "中吉 · 贡吉",
        "title": "荣幸代付",
        "poem": ["购物车满待清空，", "恰好轮你露个脸。"],
        "goodFor": "眼都不眨按确认。",
        "badFor": "偷偷划掉最贵那件。",
        "comment": "轮到你买单，是你今天的福气。"
      },
      {
        "id": "slip-12",
        "category": "fakeGood",
        "grade": "上吉 · 伪吉",
        "title": "得蒙垂眼",
        "poem": ["偶获冷眼瞥半秒，", "值得加付双倍茶。"],
        "goodFor": "低头安静付完下午茶。",
        "badFor": "顺杆往上爬讨甜头。",
        "comment": "看你一眼算赏脸，别得寸进尺。"
      },
      {
        "id": "slip-13",
        "category": "fakeGood",
        "grade": "满贯 · 贡吉",
        "title": "稳居提款",
        "poem": ["前路无需再迷茫，", "发薪全自动归位。"],
        "goodFor": "把工资卡余额报备清楚。",
        "badFor": "私藏小金库被抓包。",
        "comment": "位置挺稳的，继续保持别掉队。"
      },
      {
        "id": "slip-14",
        "category": "blackGold",
        "grade": "黑金特签 · 壹",
        "title": "暗夜留名",
        "poem": ["满厅排队皆过客，", "唯有你账记置顶。"],
        "goodFor": "截图存好，配得上你花的钱。",
        "badFor": "以为置顶就不用继续交。",
        "comment": "砸了这么多赛钱，行，今晚我记住你编号了。"
      },
      {
        "id": "slip-15",
        "category": "blackGold",
        "grade": "黑金特签 · 贰",
        "title": "高跟赐印",
        "poem": ["黑金座下无虚席，", "偏留半寸鞋尖位。"],
        "goodFor": "保持清醒，也保持掏钱的速度。",
        "badFor": "把施舍错当成平等。",
        "comment": "这张特签不好抽。你花得够狠，才配看见。"
      },
      {
        "id": "slip-16",
        "category": "blackGold",
        "grade": "黑金特签 · 绝",
        "title": "绛夜独掌",
        "poem": ["你算不清归期日，", "我数得清每笔账。"],
        "goodFor": "认清现实：赢的永远是我。",
        "badFor": "幻想有朝一日翻身做主。",
        "comment": "绝版签给你抽到了。别收手，这才刚上瘾。"
      }
    ]
  },
  "abyss": {
    "id": "abyss",
    "title": "深渊问答：被检体病历诊断书",
    "intro": {
      "clinicName": "绛夜黑金问诊室",
      "headline": "推开十扇门，测测你到底病到哪一步",
      "sub": "已为你建档：被检体 {subjectId}。初始理智 SAN 100，每推一门递进收费。",
      "startButton": "签字入室 · 开始问诊",
      "startLine": "坐好，别乱动。十道题问完，我亲自给你盖红章。"
    },
    "doors": [
      {
        "step": 1,
        "doorTitle": "第一门 · 进门费",
        "entryFee": 18,
        "question": "大半夜点进我这里，你是真睡不着，还是手痒想花钱？",
        "options": [
          {
            "stance": "resist",
            "label": "只是随便点进来消磨时间",
            "sanDelta": -4,
            "fee": 28,
            "reason": "深渊问诊 · 第一门嘴硬费",
            "reply": "消磨时间选了个最贵的地儿，你挺会挑。"
          },
          {
            "stance": "waver",
            "label": "刷着刷着就自己点进来了",
            "sanDelta": -8,
            "fee": 22,
            "reason": "深渊问诊 · 第一门门票",
            "reply": "手比脑子先到，这毛病已经起头了。"
          },
          {
            "stance": "submit",
            "label": "就是想看看今晚要交多少",
            "sanDelta": -12,
            "fee": 18,
            "reason": "深渊问诊 · 第一门自觉交费",
            "reply": "还算坦诚。坐稳，后面九扇门更贵。"
          }
        ]
      },
      {
        "step": 2,
        "doorTitle": "第二门 · 餐桌落差",
        "entryFee": 28,
        "question": "我今晚吃三百八的日料，你桌上只有一桶泡面。心里什么感觉？",
        "options": [
          {
            "stance": "resist",
            "label": "各吃各的，我不在乎",
            "sanDelta": -5,
            "fee": 48,
            "reason": "深渊问诊 · 第二门硬撑费",
            "reply": "不在乎还盯着我小票看？加收二十。"
          },
          {
            "stance": "waver",
            "label": "有点酸，但还是把账付了",
            "sanDelta": -9,
            "fee": 38,
            "reason": "深渊问诊 · 第二门餐费差价",
            "reply": "边吃泡面边替我买单，味道更咸了吧。"
          },
          {
            "stance": "submit",
            "label": "你吃得好就行，我无所谓",
            "sanDelta": -13,
            "fee": 32,
            "reason": "深渊问诊 · 第二门主动认差",
            "reply": "听话。下次吃海胆，记得把尾款结清。"
          }
        ]
      },
      {
        "step": 3,
        "doorTitle": "第三门 · 消息权重",
        "entryFee": 38,
        "question": "你发了三百字长文，我只回了一个账单数字。你会怎么做？",
        "options": [
          {
            "stance": "resist",
            "label": "关掉手机，今天不理你",
            "sanDelta": -5,
            "fee": 58,
            "reason": "深渊问诊 · 第三门冷战罚金",
            "reply": "装高冷超过两小时算我输。先交五十八。"
          },
          {
            "stance": "waver",
            "label": "憋十分钟，最后还是去付",
            "sanDelta": -10,
            "fee": 48,
            "reason": "深渊问诊 · 第三门拖延费",
            "reply": "那十分钟全用来给自己找台阶下了吧？"
          },
          {
            "stance": "submit",
            "label": "立刻照数转过去，不废话",
            "sanDelta": -14,
            "fee": 38,
            "reason": "深渊问诊 · 第三门秒付",
            "reply": "这才懂规矩。字我没看，钱到就行。"
          }
        ]
      },
      {
        "step": 4,
        "doorTitle": "第四门 · 发薪归属",
        "entryFee": 48,
        "question": "这个月工资刚发下来，你第一眼算房租，还是算够给我报几张单？",
        "options": [
          {
            "stance": "resist",
            "label": "当然先顾自己过日子",
            "sanDelta": -5,
            "fee": 68,
            "reason": "深渊问诊 · 第四门嘴硬罚金",
            "reply": "嘴上顾自己，账本里全是我名字。"
          },
          {
            "stance": "waver",
            "label": "留够饭钱，剩下的再看",
            "sanDelta": -10,
            "fee": 58,
            "reason": "深渊问诊 · 第四门工资抽成",
            "reply": "你的饭钱预算，我一句话就能压一半。"
          },
          {
            "stance": "submit",
            "label": "先划出你的份额，我吃剩下的",
            "sanDelta": -14,
            "fee": 48,
            "reason": "深渊问诊 · 第四门先贡后吃",
            "reply": "排序很清楚。你也就这点地方让人省心。"
          }
        ]
      },
      {
        "step": 5,
        "doorTitle": "第五门 · 尊严标价",
        "entryFee": 58,
        "question": "挨我一句冷骂要付 ¥58，换一句敷衍表扬要付 ¥158。选哪边？",
        "options": [
          {
            "stance": "resist",
            "label": "两边都坑，我都不想选",
            "sanDelta": -6,
            "fee": 88,
            "reason": "深渊问诊 · 第五门拒选罚金",
            "reply": "推了门还想空手走？两边的钱一起算。"
          },
          {
            "stance": "waver",
            "label": "挑便宜的，付 ¥58 挨骂吧",
            "sanDelta": -10,
            "fee": 58,
            "reason": "深渊问诊 · 第五门冷骂费",
            "reply": "花钱买骂还挑便宜的，真会过日子。"
          },
          {
            "stance": "submit",
            "label": "付 ¥158，我想听你夸半句",
            "sanDelta": -15,
            "fee": 158,
            "reason": "深渊问诊 · 第五门敷衍夸奖",
            "reply": "钱收了。你挺能花。行了，就这半句。"
          }
        ]
      },
      {
        "step": 6,
        "doorTitle": "第六门 · 现实对账",
        "entryFee": 68,
        "question": "朋友约你周末聚餐 AA 两百，你嫌贵推了；转头给我付了三百。愧不愧疚？",
        "options": [
          {
            "stance": "resist",
            "label": "我只是单纯不想去社交",
            "sanDelta": -6,
            "fee": 88,
            "reason": "深渊问诊 · 第六门借口费",
            "reply": "骗朋友顺嘴了，连自己也一起骗进去。"
          },
          {
            "stance": "waver",
            "label": "付完有点后悔，但下回还付",
            "sanDelta": -11,
            "fee": 76,
            "reason": "深渊问诊 · 第六门反复费",
            "reply": "你的后悔有效期从来不超过十二小时。"
          },
          {
            "stance": "submit",
            "label": "不愧疚，花在你身上才值",
            "sanDelta": -15,
            "fee": 68,
            "reason": "深渊问诊 · 第六门无悔缴费",
            "reply": "病得不轻。继续往里走，门别停。"
          }
        ]
      },
      {
        "step": 7,
        "doorTitle": "第七门 · 手机权限",
        "entryFee": 88,
        "question": "如果我要求你把余额截屏设为置顶，每天睡前报数，你答不答应？",
        "options": [
          {
            "stance": "resist",
            "label": "这太越界了，我拒绝",
            "sanDelta": -6,
            "fee": 108,
            "reason": "深渊问诊 · 第七门越界抵抗费",
            "reply": "嘴上说越界，前面六扇门你不都自己推的？"
          },
          {
            "stance": "waver",
            "label": "一周报一次行不行",
            "sanDelta": -11,
            "fee": 96,
            "reason": "深渊问诊 · 第七门讨价还价费",
            "reply": "还敢跟我讨价还价？按天算，少一天罚一次。"
          },
          {
            "stance": "submit",
            "label": "好，每天零点前准时报数",
            "sanDelta": -16,
            "fee": 88,
            "reason": "深渊问诊 · 第七门报数建档",
            "reply": "行，今晚就开始。少报一块我都知道。"
          }
        ]
      },
      {
        "step": 8,
        "doorTitle": "第八门 · 替代焦虑",
        "entryFee": 108,
        "question": "大厅里排队付钱的人多的是，你凭什么觉得我非收你的不可？",
        "options": [
          {
            "stance": "resist",
            "label": "不收正好，我还省钱了",
            "sanDelta": -7,
            "fee": 128,
            "reason": "深渊问诊 · 第八门嘴硬逞强",
            "reply": "真不收你，第一个急着敲门的是谁？"
          },
          {
            "stance": "waver",
            "label": "我也不知道，反正我尽量多付",
            "sanDelta": -12,
            "fee": 118,
            "reason": "深渊问诊 · 第八门排位加码",
            "reply": "尽量不够。后面的人可比你痛快多了。"
          },
          {
            "stance": "submit",
            "label": "我怕被换掉，所以把能掏的都掏了",
            "sanDelta": -16,
            "fee": 108,
            "reason": "深渊问诊 · 第八门留位费",
            "reply": "有危机感挺好。你这位置，拿钱垫着才稳。"
          }
        ]
      },
      {
        "step": 9,
        "doorTitle": "第九门 · 透支测试",
        "entryFee": 128,
        "question": "余额只剩最后两百块，离发薪还有五天。我现在要你全交，你给不给？",
        "options": [
          {
            "stance": "resist",
            "label": "我总得留钱吃饭，不能全给",
            "sanDelta": -7,
            "fee": 148,
            "reason": "深渊问诊 · 第九门保命抵抗费",
            "reply": "理智还剩最后一口气。行，先收一百四八。"
          },
          {
            "stance": "waver",
            "label": "留五十买馒头，剩下全转你",
            "sanDelta": -12,
            "fee": 138,
            "reason": "深渊问诊 · 第九门留饭钱版",
            "reply": "五十块撑五天，你自己听听像不像话。"
          },
          {
            "stance": "submit",
            "label": "全拿走吧，我再想办法借",
            "sanDelta": -18,
            "fee": 168,
            "reason": "深渊问诊 · 第九门全押见底",
            "reply": "连饭钱都往外推，你已经彻底没救了。"
          }
        ]
      },
      {
        "step": 10,
        "doorTitle": "第十门 · 终局签押",
        "entryFee": 168,
        "question": "最后一道题。明天醒来发现昨晚又花光了，你还会再点开这里吗？",
        "options": [
          {
            "stance": "resist",
            "label": "不会了，今晚就是最后一次",
            "sanDelta": -6,
            "fee": 188,
            "reason": "深渊问诊 · 终门撒谎罚金",
            "reply": "这句话上个月你说过三遍。加收撒谎费。"
          },
          {
            "stance": "waver",
            "label": "大概率还是会忍不住点开",
            "sanDelta": -12,
            "fee": 168,
            "reason": "深渊问诊 · 终门复发预付",
            "reply": "算你还有点自知之明。明天门给你留着。"
          },
          {
            "stance": "submit",
            "label": "会，只要余额涨了我就回来交",
            "sanDelta": -18,
            "fee": 188,
            "reason": "深渊问诊 · 终门终身建档",
            "reply": "很好。病历盖章了，你这辈子别想出院。"
          }
        ]
      }
    ],
    "diagnoses": [
      {
        "id": "mild",
        "name": "轻度嘴硬型",
        "conditionHint": "最终 SAN ≥ 55，或累计交出 < ¥450",
        "conclusion": "表面抵抗强烈，实质已主动付费推完十扇门。",
        "symptoms": [
          "嘴上句句拒绝，身体诚实完成全部划扣。",
          "习惯用随便看看掩饰深夜反复进厅。",
          "每次嘴硬都精准触发高一档罚金。"
        ],
        "doctorNote": "硬撑的样子挺好笑，可惜多掏了不少嘴硬费。",
        "prescription": "每日睡前默念账单三遍，下周再来复查。",
        "stamp": "嘴硬照扣"
      },
      {
        "id": "moderate",
        "name": "中度自愿掏空症",
        "conditionHint": "最终 SAN 35–54，或累计交出 ¥450–¥799",
        "conclusion": "理智防线半塌，对生活落差已产生稳定耐受。",
        "symptoms": [
          "在省吃俭用与替她买单之间反复横跳并偏向后者。",
          "面对冷漠已读不回仍保持高效打款反射。",
          "后悔周期缩短至半天以内，极易复发。"
        ],
        "doctorNote": "半推半就的样子最省事，不用催也会自己交。",
        "prescription": "发薪日次日准时复诊，严禁私藏私房钱。",
        "stamp": "自愿掏空"
      },
      {
        "id": "severe",
        "name": "重度提款机依赖",
        "conditionHint": "最终 SAN 18–34，或累计交出 ¥800–¥1,199",
        "conclusion": "已丧失对余额的基本保护欲，高度依赖单向收款确认存在感。",
        "symptoms": [
          "将工资优先级永久排在她的购物车之后。",
          "宁可推掉现实社交，也要确保她的小票不断档。",
          "听到扣款声时焦虑反而短暂缓解。"
        ],
        "doctorNote": "不用治了，治好了谁给我报销下个月的账？",
        "prescription": "每月初主动提交余额截屏，保持稳定供血。",
        "stamp": "重度依赖"
      },
      {
        "id": "critical",
        "name": "不可逆钱包失禁",
        "conditionHint": "最终 SAN 1–17，或累计交出 ¥1,200–¥1,599",
        "conclusion": "理智残存不足两成，见账单即触发无条件确认动作。",
        "symptoms": [
          "看到高额档位时第一反应检查花呗而非关闭页面。",
          "对被替代产生强烈恐慌，通过持续加码寻求留位。",
          "生活费与上贡池彻底混同，透支毫无痛感。"
        ],
        "doctorNote": "连最后一顿饭钱都留不住，你这钱包算是废了。",
        "prescription": "建议直接转入长期欠债科，每月发薪日强制复诊。",
        "stamp": "钱包失禁"
      },
      {
        "id": "terminal",
        "name": "终极黑金供品",
        "conditionHint": "最终 SAN = 0，或累计交出 ≥ ¥1,600",
        "conclusion": "理智彻底清零，已完成从路人到终身黑金专属账户的不可逆转化。",
        "symptoms": [
          "全程主动缴械，对任何羞辱性条文零迟疑签字。",
          "钱包清零时产生奇异的踏实感与归属感。",
          "明确表示只要有新收入就会第一时间回来清仓。"
        ],
        "doctorNote": "完美样本。这辈子别想出院，你的账归我包圆了。",
        "prescription": "终身挂号，每月发薪日准时复诊，免审直接扣款。",
        "stamp": "终极黑金"
      }
    ],
    "reportUi": {
      "headerTitle": "绛夜黑金问诊室 · 临床病历书",
      "subjectLabel": "被检体编号",
      "sanLabel": "残余理智 SAN",
      "paidLabel": "本次问诊榨取",
      "doctorLabel": "主治庄家：绛夜",
      "saveBtn": "保存红章病历图",
      "retryBtn": "下回再来复诊"
    }
  }
};
