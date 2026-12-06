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
  fullbodyTransform: '09-fullbody-transform',
  popupReceipt: '10-popup-receipt',
  tutorialIntro: '11-tutorial-references',
  mirrorShatter: '12-mirror-filter-shatter',
  kyubeyAwake: '13-kyubey-shells-awake',
};
export const prologue = [
  {
    image: 'intro-night-call', motion: 'push', sound: 'popup', popup: true, title: '凌晨 00:01 的錄取通知',
    lines: [
      { kind: 'narration', text: '分組報告明天早八要交。聊天室有四個「收到」，文件裡只有一個游標。我的。' },
      { kind: 'self', text: '「拜託……能不能找個人替我上明天的早八？」' },
      { kind: 'narration', popup: true, text: '話剛出口，螢幕中央突然跳出粉紅彈窗——「恭喜錄取臨時魔法少女」。試著按右上角的 × 關掉它，或比出單手 OK。' },
    ],
  },
  {
    image: 'prologue-return-room', frames: 'popupReceipt', motion: 'right', sound: 'popup', title: '謝謝你按下同意',
    lines: [
      { kind: 'narration', text: '我按了右上角的 ×。視窗不但沒有消失，反而從電腦縫裡吐出一張長長的契約收據。' },
      { kind: 'narration', text: '收據上印著我剛才隨口抱怨的那句話——願望：「找個人替我上明天的早八」。狀態：已派員。' },
      { kind: 'self', text: '「等等，我明明按的是關閉鍵吧！這算哪門子同意書？！」' },
    ],
  },
  {
    image: 'intro-glass-double', motion: 'left', title: '衣袖先變了',
    lines: [
      { kind: 'narration', text: '筆電螢幕瞬間全黑，我在反光裡看見自己。手心明明還空著，倒影裡的袖口卻已經換成白手套與粉白緞帶。' },
      { kind: 'narration', text: '手機這時震了一下。分組群組跳出一條用我帳號傳的訊息：「我明天會到！」' },
      { kind: 'self', text: '「不是我傳的……螢幕裡那個傢伙，正準備替我去點名？」' },
    ],
  },
  {
    image: 'intro-downstairs', motion: 'push', title: '新生請走樓梯',
    lines: [
      { kind: 'narration', text: '拉開宿舍門，走廊不見了，門外直接連著學校的樓梯。牆上掛著迎新布條，樓下傳來只有週一早上才會響的鐘。' },
      { kind: 'narration', text: '地上有兩串相同缺角的鞋印，其中一串正不疾不徐地朝我走來，在門檻外停住。' },
    ],
  },
  {
    image: 'intro-locked-drawers', motion: 'right', title: '逾期未領',
    lines: [
      { kind: 'narration', text: '樓梯旁的置物櫃塞滿了學生證、褪色的鑰匙圈，還有還沒拆封的畢業袍。有幾個名字我認得，都是這學期突然沒再出現的人。' },
      { kind: 'narration', text: '每一格裡都壓著同一張回執：「出席紀錄正常。本人待領回。」' },
      { kind: 'self', text: '「原來大家不是休學……是都被派員代班了？」' },
    ],
  },
  {
    image: 'prologue-belfry', motion: 'left', sound: 'echo', title: '七點五十九分',
    lines: [
      { kind: 'narration', text: '遠方的鐘塔快敲到第八下，又倒退回第一下。一路上，只有我手腕上的錶還在正常走動。' },
      { kind: 'narration', text: '有人從鐘樓高處喊了我的名字。還沒等我張嘴，另一個我就搶先回答：「有。」' },
    ],
  },
  {
    image: 'prologue-ledger', motion: 'push', sound: 'echo', meeting: true, title: '宇宙客服 Q 比',
    lines: [
      { kind: 'narration', text: '一隻白色絨毛小獸不知何時坐上書桌。牠的玻璃紅眼沒有半點反光，嘴角維持著標準客服微笑。' },
      { kind: 'kyubey', mood: 'calm', voice: 'kyubey-welcome', text: '「和我簽訂契約，成為魔法少女吧。錄取通知已讀即生效，代課人員已經出發囉。」' },
      { kind: 'self', text: '「快把我的契約撤回！我只是抱怨早八，沒說要把整個人生交出去！」' },
      { kind: 'kyubey', mood: 'alert', text: '「依流程，必須由本人穿過結界親手撤回。不過正式魔杖目前缺貨——接下來把你手邊任何一件日常雜物舉進鏡頭，我現場幫你登記成臨時魔杖喔。」' },
    ],
  },
];

export const chapters = [
  {
    id: 'tutorial', unlock: 'fire', isTutorial: true, frames: 'tutorialIntro',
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
    arrival: '左手張掌蓄星火印、左手握拳防禦；右手握拳待機、張掌施放、比 OK 引動實物。試煉假人只負責陪練。',
    clueTitle: '報告長度合格',
    clue: '最末頁只印著「請於此處填入正文」。跨過紙堆，後方的長廊通往早八鐘樓。',
  },
  {
    id: 'bells', unlock: 'lightning', frames: 'bells',
    room: '早八鐘樓', background: 'arena-clocktower', orderLabel: '第一關 · 早八鐘樓',
    enemy: '七點五十九分魔女', epithet: '永遠停在點名前一秒的早八亡靈',
    glowColor: '#d4a465', sprite: 'bell-keeper', origin: [.49, .25], seals: 1, mechanic: 'echo', weakness: 'fire',
    rule: '假影會先舉手答到。等本體回頭，或用金屬響聲叫醒她再接火印。',
    openingLine: '「我希望早八永遠不會遲到。好消息，永遠還有一分鐘。壞消息，教授已經在台上等我三年了。」',
    weaknessReply: '「誰把鬧鐘設成點名鈴聲？那是心理傷害吧！」',
    lastWords: '「原來……沒按掉鬧鐘，自己走進教室也能算數啊……」',
    innerThought: '左腳藍白拖、右腳皮鞋。這個人是真的以為自己還可以再睡五分鐘。',
    combatBeats: {
      mid1: { speech: '「每按一次貪睡五分鐘，後排就多一個替我答到的我。剛剛那排已經修完三學年的早八。」', clue: '後排是代答到的殘影，法術會直接穿過' },
      mid2: { speech: '「等等，點名系統顯示我的出席率 400%？那樓下趴著發抖的人又是誰……」', clue: '鬧鐘響聲會震散殘影，逼出本體' },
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
    weaknessReply: '「別把水灑過來——我的簡報跟組長簽名頁全糊成一團了啦！」',
    lastWords: '「報告交了嗎？我……可以回去睡了嗎？」',
    arrival: '倒影會先往一側轉。看清楚當輪免疫，再用水霧打散它或換一道有效法術。',
    innerThought: '報告泡成紙漿，封面還清清楚楚印著四個名字。',
    combatBeats: {
      mid1: { speech: '「我負責情緒價值和幫大家按讚，封面記得放我名字喔，我真的很有貢獻！」', clue: '笑臉面具已換人，免疫屬性跟著切換' },
      mid2: { speech: '「這題超綱了，可以問組長。」三張笑臉卻一寸不差地同時轉向那張沒人坐的空椅子。', clue: '真正沒離開過討論室的人只剩組長' },
    },
    prompts: ['到底誰是組長？', '面具在模仿誰？'],
    clueTitle: '有一個人從來沒有離開',
    clue: '文件的編輯時間停在同一晚。但聊天帳號仍然每天說「我快到教室了」。',
  },
  {
    id: 'mirror', unlock: 'stone', frames: 'mirror',
    room: '碎裂社辦鏡牆', background: 'arena-mirror-clubroom', orderLabel: '第三關 · 碎裂社辦鏡牆',
    enemy: '本人驗證失敗魔女', epithet: '大頭貼認證通過，本人遭到系統遺棄',
    glowColor: '#a5bcca', sprite: 'mirror-relic', secondSprite: 'mirror-double', secondName: '照片本人',
    origin: [.50, .45], seals: 2, mechanic: 'reforge', weakness: 'stone',
    rule: '把實物輪廓移到補光上再捏合。亮面可以折回單束；攔住雙束會露出更大的接縫。',
    openingLine: '「我只是許願『本人跟修過的證件照一樣順眼』。現在它天天笑著代我點名，真正沒睡飽的我卻連門禁都刷不開。」',
    weaknessReply: '「請由照片本人操作——至於站在螢幕外淋雨的原件，目前不具備入鏡資格。」',
    lastWords: '「如果妳遇見教室裡那個總是答到得體的我……問她願不願意，借我出去曬五分鐘太陽？」',
    innerThought: '粉紅壁紙裂開的地方底下全是冰冷的水泥。原來從一開始，結界就建在沒有人來的校舍裡。',
    combatBeats: {
      mid1: { speech: '「補光正常，微笑標準。本尊情緒過低，已移送廢棄壁紙背後當作背景電池。」', clue: '鏡牆只承認光鮮的副本' },
      mid2: { speech: '「為了過件我疊了十九層濾鏡……疊到後來，連我自己都忘了第零張長怎樣。」', clue: '照片本人會記住剛命中的法術' },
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
    enemy: '一次過件使魔', epithet: '本人應檢附本人正本一份，影本不予退還',
    glowColor: '#a6bda6', sprite: 'returner', origin: [.50, .23], seals: 2, mechanic: 'sidestep', weakness: 'wind',
    rule: '收件的手會穿透護盾。指向安全側閃開，或出示貼身物讓它停手驗件。',
    openingLine: '「我許願所有申請都一次過件，真的全過了。唯一需繳交的附件是我本人，目前裝訂在左側抽屜。」',
    weaknessReply: '「稍等，這份附件竟然有體溫與指紋……標準流程沒有教過這項！」',
    lastWords: '「原來『由本人撤回』也是合法按鈕……為什麼六隻手都不准去按？」',
    innerThought: '六隻蒼白的手拼命蓋住條款最底端那行小字——『原件本人得隨時撤回』。',
    combatBeats: {
      mid1: { speech: '「免補件、免排隊——代價只是把多餘的『本人』交給我們裝訂歸檔。」', clue: '出示貼身物可迫使牠停手驗件' },
      mid2: { speech: '「您的學籍與餘生已核章過件；至於會哭會累的您本人，屬於逾期違建，請現場銷毀。」', clue: '打開掌心時可用風印切開印記' },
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
  enemy: GUIDE_NAME, epithet: '代課免錢，代過餘生作為贈品附送',
  lastWords: '「契約已作廢。那麻煩您，記得準時去趕那堂沒有我代勞的早八囉。」',
  glowColor: '#bd9e77', sprite: 'ember-surety-1', origin: [.47, .32], seals: 1,
  arrival: '聚光燈下坐著白絨毛玩偶。舞台布幕陰影裡，還疊著十幾隻一模一樣笑著的空殼。',
  acts: [
    { title: '代簽人', mechanic: 'echo', weakness: 'water', maxHp: 120, sprite: 'ember-surety-1', origin: [.47, .32],
      rule: '代簽殘影會讓法術穿透。等本體開口再施法。',
      line: '「你不想早八，我幫你找個永遠不會遲到的替身去上。既然她連報告都不喊累，順便連你的餘生一併代過，能量效率不是最高嗎？」' },
    { title: '預填答案', mechanic: 'memory', weakness: 'stone', maxHp: 145, sprite: 'ember-surety-2', origin: [.47, .33],
      rule: 'Q 比會照抄上一道命中的法術。換一種屬性讓答案作廢。',
      line: '「你總是在嫌麻煩的時候按同意。所有人嘴上都說想自己選，直到真的要自己承擔凌晨的狼狽與早八的困頓，對吧？」' },
    { title: '自動續約', mechanic: 'sidestep', weakness: 'wind', maxHp: 150, sprite: 'ember-surety-3', origin: [.50, .28],
      rule: '黑觸手能穿透護盾。指向安全側閃開，或捏合用開場原件卡住牠。',
      line: '「系統偵測到你持有未經磨皮的原始生活物證。奇了怪了……被抽空情緒之後，人類通常早就忘了自己原本長什麼樣子。」' },
  ],
};

export const redemption = {
  signature: {
    image: 'ending-signature', title: '撤回不需要客服同意',
    text: 'Q 比退進聚光燈陰影。明明當初只按了一個右上角 ×，契約最底下卻用系統字體寫滿了我的名字——緊跟著我那句只想有人代課的抱怨。',
    detail: '我第一次沒有略過條款。「凡仍保有最初實物之本人，得當場撤回。」',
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
    image: 'ending-embrace', frames: 'tear', title: '狼狽一點也沒關係',
    text: '兩半契約落下。水泥縫裡透進晨光，不必誰替我上早八、也不用完美大頭貼——這個掛著黑眼圈的我，才是我自己。',
    detail: '然後，宿舍的早八鬧鐘響了。',
  },
  morning: {
    image: 'ending-morning', title: '真結局 · 今天我會晚一點到',
    text: '宿舍一樣亂，早八一樣沒逃掉。我拿起昨晚一起撐過一切的那件日常小物，自己傳訊息給組員：「我今天會晚一點到。」',
    detail: '這次，是本人親自按下的送出。',
  },
};
