export const GAME_TITLE = '臨時魔法少女';
export const GUIDE_NAME = 'Q 比';

export const sceneFrames = {
  transformation: '01-transformation',
  bells: '02-early-attendance-entrance',
  flood: '03-flooded-chorus-entrance',
  mirror: '04-mirror-screen-tear-entrance',
  archive: '05-registrar-entrance',
  door: '06-contract-door',
  surety: '07-kyubey-entrance',
  tear: '08-tear-the-contract',
};
export const prologue = [
  {
    image: 'intro-night-call', motion: 'push', title: '凌晨 00:01 的錄取通知',
    text: '分組報告明天早八要交。聊天室有四個「收到」，文件裡有一個游標。我的。',
    detail: '螢幕跳出「恭喜錄取臨時魔法少女」。我只想找關閉鍵。',
  },
  {
    image: 'prologue-return-room', motion: 'right', title: '謝謝你按下同意',
    text: '我按了右上角的 ×。視窗縮成一張收據，內容是我剛剛隨口抱怨的那句話。',
    detail: '願望：「能不能找個人替我上明天的早八？」狀態：已派員。',
  },
  {
    image: 'intro-double-key', frames: 'transformation', motion: 'push', title: '魔杖目前缺貨',
    text: '桌邊的聲音說，正式魔杖要等下學期。我抓住手邊的東西，衣袖瞬間變了，手裡那一件還留著平常用的痕跡。',
    detail: '「請大聲念出它的商品全名。」我小聲念完。它說收音很好。',
  },
  {
    image: 'intro-glass-double', motion: 'left', title: '視訊已加入',
    text: '我在筆電黑掉的螢幕裡看見自己。我的手已經放下，倒影還握著東西，像在等老師點名。',
    detail: '群組跳出一條用我帳號傳的訊息。「我明天會到！」',
  },
  {
    image: 'intro-downstairs', motion: 'push', title: '新生請走樓梯',
    text: '宿舍的門打開後，我看見學校的樓梯。牆上是迎新掛旗，樓下傳來只有週一早上才會響的鐘。',
    detail: '地上兩串鞋印有相同的缺角。其中一串朝我走來，在門外停住。',
  },
  {
    image: 'intro-locked-drawers', motion: 'right', title: '逾期未領',
    text: '置物櫃放著學生證、褪色的鑰匙圈和還沒拆封的畢業袍。幾張名牌我認得，都是這學期突然沒再來的人。',
    detail: '每格都有同一張紙。「出席紀錄正常。本人待領回。」',
  },
  {
    image: 'prologue-belfry', motion: 'left', sound: 'echo', title: '七點五十九分',
    text: '遠方的鐘快敲到八下，又從第一下開始。我才發現，一路上只有我的手錶還正常走。',
    detail: '有人從鐘樓喊我的名字。另一個我立刻說：「有。」',
  },
  {
    image: 'prologue-ledger', motion: 'push', meeting: true, title: '宇宙客服 Q 比',
    text: '白色絨毛小獸坐在我的書桌上。牠的眼睛沒有反光，嘴角卻一直掛著很客氣的笑。',
    guide: '「我是 Q 比。錄取通知已讀即生效。拿一件日常用品給鏡頭看，我會把它登記成臨時魔杖。」',
  },
];

export const chapters = [
  {
    id: 'tutorial', unlock: 'fire', isTutorial: true,
    room: '星光變身試煉場', background: 'arena-tutorial', orderLabel: '新手訓練 · 第一頁',
    enemy: '參考文獻稻草偶', epithet: '十四公尺報告的最後一頁',
    glowColor: '#d6b27a', sprite: 'tutorial-dummy', origin: [.50, .36], seals: 1, maxHp: 110, mechanic: 'tutorial',
    openingLine: '「拜託幫我把報告變長一點。現在十四公尺。正文還沒寫。」',
    weaknessReply: '「救命，我的參考文獻有感覺！」',
    lastWords: '「請於此處……填入正文。」',
    innerThought: '這個長度絕對過關。除非老師真的會讀。',
    combatBeats: {
      mid1: { speech: '「火力有了。再補三則文獻，最好老師沒聽過。」', clue: '張掌蓄火，右手推掌施放' },
      mid2: { speech: '「正文佔不到一頁，你可以寫『詳見附錄』。」', clue: '捏合引動實物，再用法術追擊' },
    },
    arrival: '左手張掌蓄火，右手推掌施放。右手也能捏合引動實物。試煉假人只負責挨打。',
    clueTitle: '報告長度合格',
    clue: '最末頁只印著「請於此處填入正文」。跨過紙堆，後方的長廊通往早八鐘樓。',
  },
  {
    id: 'bells', unlock: 'lightning', frames: 'bells',
    room: '早八鐘樓', background: 'arena-clocktower', orderLabel: '第一關 · 早八鐘樓',
    enemy: '七點五十九分魔女', epithet: '教授早到三年，友情提醒還有一分鐘',
    glowColor: '#d4a465', sprite: 'bell-keeper', origin: [.49, .25], seals: 1, mechanic: 'echo', weakness: 'fire',
    rule: '假影會先舉手答到。等本體回頭，或用金屬響聲叫醒她再接火印。',
    openingLine: '「我希望早八永遠不會遲到。好消息，永遠還有一分鐘。壞消息，教授已經來三年了。」',
    weaknessReply: '「誰讓鬧鐘真的響了？我還沒刷牙！」',
    lastWords: '「好。這一聲『到』……請讓我自己答。」',
    innerThought: '一邊拖鞋、一邊皮鞋。這個人是真的以為自己只睡五分鐘。',
    combatBeats: {
      mid1: { speech: '「每按一次稍後提醒，後排就多一個我。剛剛那排從上學期開始舉手。」', clue: '後排是代答到的殘影' },
      mid2: { speech: '「等等，我的名字為什麼有四個人答到？算了，至少不用點第二次。」', clue: '鬧鐘一亂，本體就會轉頭' },
    },
    prompts: ['妳許了什麼願？', '為什麼時鐘不走？'],
    arrival: '她會讓假影先答到。等身體轉正再打；拿鑰匙或會響的金屬揪出本體，更省一輪。',
    clueTitle: '點名表有一筆昨天的簽到',
    clue: '胸前的鬧鐘掉出一張休學學長的學生證。系統紀錄卻顯示，他今天早八又全勤。',
  },
  {
    id: 'flood', unlock: 'water', frames: 'flood',
    room: '水淹討論室', background: 'arena-flooded-study', orderLabel: '第二關 · 水淹討論室',
    enemy: '已讀組員魔女', epithet: '共同作者四位，實際游標一個',
    glowColor: '#79aeba', sprite: 'drowned-archivist', origin: [.51, .27],
    seals: 2, maxHp: 230, mechanic: 'cycle', weakness: 'lightning',
    attackCues: ['收到', '我等等傳', '精神上支持'],
    rule: '每面笑臉擋的法術不同。瓶罐的水霧能引走倒影，浸濕時接雷印效果更好。',
    openingLine: '「我只想讓每個組員都有貢獻。結果一個『收到』、兩個貼圖，全部被算成共同成果。」',
    lastWords: '「報告交了嗎？我……可以回去睡了嗎？」',
    arrival: '倒影會先往一側轉。看清楚當輪免疫，再用水霧打散它或換一道有效法術。',
    innerThought: '報告泡成紙漿，封面還清清楚楚印著四個名字。',
    combatBeats: {
      mid1: { speech: '「我負責情緒價值，封面記得放我名字喔！」', clue: '面具已換組員，也會換免疫' },
      mid2: { speech: '「這部分我不太清楚，可以問組長。」三張臉同時轉向同一個人。', clue: '組長一直留在這裡完成報告' },
    },
    prompts: ['到底誰是組長？', '面具在模仿誰？'],
    clueTitle: '有一個人從來沒有離開',
    clue: '文件的編輯時間停在同一晚。但聊天帳號仍然每天說「我快到教室了」。',
  },
  {
    id: 'mirror', unlock: 'stone', frames: 'mirror',
    room: '碎裂社辦鏡牆', background: 'arena-mirror-clubroom', orderLabel: '第三關 · 碎裂社辦鏡牆',
    enemy: '本人驗證失敗魔女', epithet: '大頭貼核對通過，本人核對失敗',
    glowColor: '#a5bcca', sprite: 'mirror-relic', secondSprite: 'mirror-double', secondName: '照片本人',
    origin: [.50, .45], seals: 2, mechanic: 'reforge', weakness: 'stone',
    rule: '把實物輪廓移到補光上再捏合。亮面可以折回單束；攔住雙束會露出更大的接縫。',
    openingLine: '「我希望本人跟大頭貼一樣好看。現在我的臉刷不開門，大頭貼倒是天天進出。」',
    weaknessReply: '「請由照片本人操作。背景現實尚未通過審核。」',
    lastWords: '「如果妳看見教室裡那個我……幫我問她，能不能有一天讓我自己點頭？」',
    innerThought: '破掉的粉色底下全是水泥。原來這一面牆一直在學校裡。',
    combatBeats: {
      mid1: { speech: '「補光正常，表情正常。本尊異常，請由照片本人操作。」', clue: '鏡子的認證以副本為準' },
      mid2: { speech: '「我換到第十九張濾鏡才過件。第零張……我已經記不清了。」', clue: '照片本人會記住剛命中的法術' },
    },
    prompts: ['照片裡有誰？', '為什麼要翻面？'],
    arrival: '先移動手，把輪廓對準補光。裂開第一層後，翻面讓鏡子看見它從沒登記過的角度。',
    clueTitle: '簽到的是我的副本',
    clue: '我移開手，玻璃裡的物品還停在原位。裂口後有一間教室，坐著一個用我聲音答到的人。',
    detail: '每次有人在教室替我們應聲，這邊的魔女就亮一下。原來結界一直拿被留下的人供電。',
  },
  {
    id: 'archive', unlock: 'wind', frames: 'archive',
    room: '深夜學籍室', background: 'arena-campus-registrar', orderLabel: '第四關 · 深夜學籍室',
    enemy: '一次過件使魔', epithet: '請繳本人正本一份，影本兩份',
    glowColor: '#a6bda6', sprite: 'returner', origin: [.50, .23], seals: 2, mechanic: 'sidestep', weakness: 'wind',
    rule: '收件的手會穿透護盾。指向安全側閃開，或出示貼身物讓它停手驗件。',
    openingLine: '「我許願所有申請都一次過件，真的全過了。唯一附件是我本人，麻煩放在櫃檯左側。」',
    weaknessReply: '「稍等，附件有溫度。我需要請示承辦人。」',
    lastWords: '「撤回……原來也算合格的申請。那我以前怎麼沒看過？」',
    innerThought: '最不起眼的小字寫著「原件本人得撤回」。六隻手一起去遮。',
    combatBeats: {
      mid1: { speech: '「本人免填本人欄位。本人需要附在附件欄位。」', clue: '出示貼身物可迫使它停手查驗' },
      mid2: { speech: '「您已過件。您本人還沒過門禁，請本人親自到場。」', clue: '打開掌心時可用風印切開印記' },
    },
    prompts: ['我可以撤回嗎？', '為什麼附件是我？'],
    arrival: '風聲指向收件手出現的一側。用食指往另一邊閃，或捏合出示貼身物讓它驗件。',
    clueTitle: '撤回按鈕在最後一扇門後',
    clue: '我把貼住條款的手一根根掀開。「原件本人得撤回。」門後傳來 Q 比那種過度客氣的聲音。',
    detail: '「已完成代課。代回訊息、代畢業和代過餘生是贈品。」',
  },
];

export const finalChapter = {
  id: 'surety', frames: 'surety', background: 'arena-contract-stage',
  room: '契約結算舞台', orderLabel: '終戰 · 宇宙客服結算組',
  enemy: GUIDE_NAME, epithet: '代課完成，代過餘生為贈品',
  lastWords: '「撤回成功。依照流程，請為本次代活服務評分。」',
  glowColor: '#bd9e77', sprite: 'ember-surety-1', origin: [.47, .32], seals: 1,
  arrival: '舞台中央坐著白絨毛小獸。幕後每個角落還坐著一隻，一模一樣地微笑。',
  acts: [
    { title: '代簽人', mechanic: 'echo', weakness: 'water', maxHp: 120, sprite: 'ember-surety-1', origin: [.47, .32],
      rule: '代簽殘影會讓法術穿透。等本體開口再施法。',
      line: '「你不想早八，我派人替你去了。既然她答到更準時，我順便把餘生也交給她。你不是應該很輕鬆嗎？」' },
    { title: '預填答案', mechanic: 'memory', weakness: 'stone', maxHp: 145, sprite: 'ember-surety-2', origin: [.47, .33],
      rule: 'Q 比會照抄上一道命中的法術。換一種屬性讓答案作廢。',
      line: '「我會記住你上一個答案。你總是按同意。所有人都說想要自己的選擇，直到選擇真的需要由自己來做。」' },
    { title: '自動續約', mechanic: 'sidestep', weakness: 'wind', maxHp: 150, sprite: 'ember-surety-3', origin: [.50, .28],
      rule: '契約帶穿透護盾。指向安全側閃開，或捏合讓開場原件卡住契約。',
      line: '「請勿在扣款期間離席。親自撤回的人必須是本人。奇怪，你手上那件東西為什麼還在？」' },
  ],
};

export const redemption = {
  signature: {
    image: 'ending-signature', title: '撤回不需要客服同意',
    text: 'Q 比往後退了一步。我看見申請表底下有我的姓，還有那句想請人代上早八的抱怨。',
    detail: '我第一次看完小字。「持原件者得撤回。」',
  },
  return: {
    image: 'ending-invite', title: '出示原件',
    text: '我把開場拿到鏡頭前的原件放到驗件槽。倒影還緊抱著它，像它放開以後就什麼都沒有了。',
    detail: '這一件由你選出，和它登記時看到的是同一件。',
  },
  invite: {
    image: 'ending-embrace', title: '兩手撕開契約',
    text: '我把契約拉到胸前。它還想擠出一欄「您確定嗎」，紙太窄只印到「您」。',
    detail: '伸開雙手，把兩邊拉開。',
  },
  embrace: {
    image: 'ending-embrace', frames: 'tear', title: '續約失敗',
    text: '兩半契約落下。水泥縫裡進來一線晨光，背面那個我也終於跟著放手。',
    detail: '然後是宿舍鬧鐘的聲音。',
  },
  morning: {
    image: 'ending-morning', title: '真結局 · 今天我會晚一點到',
    text: '宿舍還是很亂，早八還是很早。我傳訊息給組員：「我今天會晚一點到。」這回自己按了送出。',
    detail: '螢幕角落浮出一條通知。「撤回成功。你的副本提出了一份申訴。她說，她也想要自己的人生。」',
  },
};
