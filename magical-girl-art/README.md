# 臨時魔法少女｜前一版素材草案

目前遊戲使用 `public/assets/` 裡的整合素材。Q 比版過場的首尾幀在 `kyubey/video-keyframes/`。

[素材總覽](preview.jpg) · [過場首尾幀總覽](keyframes-preview.jpg) · [首尾幀 PNG](video-keyframes)

畫面使用奶白指套與莓紅袖口的二次元雙手、手繪校園和有布料、玻璃、金屬質感的魔女。序章以暖色宿舍為主。第三關撕開粉紅鏡牆後，露出水泥、日光燈和繼續上課的副本。

## 替換素材

`replacements/` 有 61 個 WebP，逐一對應現版 `public/assets` 的圖片檔名。透明素材保留 alpha。舊版草圖的檔名對應新版的彩色手勢圖。

`extras/` 有六張按關卡拆開的戰場圖、獨立的教學假人和右手捏合圖。接入新版故事時，優先用下表的獨立戰場圖，因為舊版有些場景與序章共用同一個檔案。原本教學幻影也與導引共用立繪，現在可以將它們分開。

| 場景 | 背景 | 角色圖片 |
| --- | --- | --- |
| 星光變身試煉場 | `extras/arena-tutorial.webp` | `extras/tutorial-dummy.webp` |
| 早八鐘樓 | `extras/arena-clocktower.webp` | `bell-keeper` 的待機、蓄勢與攻擊圖 |
| 水淹討論室 | `extras/arena-flooded-study.webp` | `drowned-archivist` 的待機、蓄勢與攻擊圖 |
| 碎裂社辦鏡牆 | `extras/arena-mirror-clubroom.webp` | `mirror-relic` 的三個姿勢和 `mirror-double.webp` |
| 深夜學籍室 | `extras/arena-campus-registrar.webp` | `returner` 的三個姿勢和 `returner-hand-poses.webp` |
| 粉紅契約舞台 | `extras/arena-contract-stage.webp` | `ember-surety-1.webp` 到 `ember-surety-3.webp` 對應補章的三階段 |

四張 `ember-elf-silver-*.webp` 對應補章的平靜、警示、動搖與釋然表情。`handheld-manuscript.webp` 是留有排字空間的展開契約。第一人稱握物由 `holding-hand.webp` 開始定位，接入時可依新手型調整前景手指遮罩，使實物落在拇指與指腹之間。

## 過場首尾幀

每段都在 `video-keyframes/` 內提供同檔名詞幹的 `-start.png` 和 `-end.png`，統一輸出 1280 × 720。將左欄的圖對輸入影片生成模型，並把右欄動作用作運鏡說明。

| 檔名詞幹 | 影片中的主要動作 |
| --- | --- |
| `01-transformation` | 宿舍鏡位置固定。粉紅紙帶繞過手腕，露出奶白手套和手中的水瓶。補章留在桌上。 |
| `02-early-attendance-entrance` | 點名紙沿石地吹起，魔女從拱門走進來，胸前的鬧鐘與手上的板夾晃動。 |
| `03-flooded-chorus-entrance` | 黑咖啡色水面先起波紋，幾張笑臉依序浮起，雨衣魔女才從水裡站直。 |
| `04-mirror-screen-tear-entrance` | 裂縫從鏡心竄到畫面邊緣，鏡片往兩側翻開，巨型相機光圈向前探出。 |
| `05-registrar-entrance` | 抽屜顫動，一張文件滑過地面，使魔走到契約門前並逐一張開手臂。 |
| `06-contract-door` | 門中央的印記鬆脫，兩側紙門向外撕開，露出粉紅舞台。 |
| `07-stamp-boss-entrance` | 布幕拉開，舞台中央的補章從陰影進入燈下，收據紙慢慢向前滑。 |
| `08-tear-the-contract` | 雙手把粉紅契約拉緊，紙帶從中央斷開。雙手鬆開後，宿舍晨光照進門縫。 |

這份素材包供新版接入使用，現行遊戲仍由原有素材路徑載入。首尾幀可直接提供給影片生成模型。
