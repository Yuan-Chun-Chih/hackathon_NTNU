# 深淵實物煉金師｜歸還清冊

一張已經簽名的失物招領單，把玩家帶到地下清冊。序章有八幕，以第一人稱字幕和插畫運鏡敘事。前七幕由玩家自己發現線索，第八幕才遇見燼燈。故事可以用手勢換幕，也可選擇自動播放。完成前廳試煉與四座地城後，可以決定如何處理最後一頁。

在鏡頭前舉起手邊的物品。Gemini 依照看得見的特徵，自動選出一種能破解光束的用途並裝備。每打碎一層封印就離真相更近一步。

## 本機試玩

使用 Node.js 22 以上版本。在本目錄執行 `npm ci` 和 `npm run dev`（或用 pnpm：`pnpm install`、`pnpm dev`），再開啟 [本機遊戲](http://localhost:4173)。

- 序章按「開鏡與音效」，依瀏覽器提示允許攝影機。張掌右揮前進，左揮可回上一幕。長廊每次揮掌走一步，也可以按住 `W` 或點「向前邁步」。長廊、階梯和門扇有 3D 的步伐視角，無法啟用 WebGL 時會使用插畫走廊。進場後將實物放進金框，停穩約一秒即會掃描。也可上傳照片或用示範物品演練。
- 每關第一次迎戰前會展開手稿，捏合收起。雙手同時捏合可再打開手稿，戰鬥會暫停，手稿列出本次已學會的法術。
- 前廳只解鎖張掌蓄火，後續依序解鎖比 V 蓄雷、食指朝上蓄水、拇指朝上蓄石、三指蓄風。雙手模式由左手蓄力、右手張掌施放；右手單獨捏合可使用實物。單手模式蓄力後捏合施放，未蓄力時捏合使用實物。
- 每關的實物可共鳴兩次。金屬或會發聲的實物能把誦名人引向假鐘，再用火印追擊。湧霧型實物能讓溺印司書朝錯側出手，再以雷印導電。司書若免疫雷印，提示會改列能命中的法術。亮面或不透光的寬面能讓鏡眼露出接縫，翻面鑑定的反差也能使接縫敞開。鏡中代領者會免疫上一次命中的法術。
- 歸物者的風吹向危險側，約 480 毫秒後才亮紅光。抓擊會穿過護盾與防禦，用食指朝相反的一側閃避，或在抓擊時引動貼身物，讓它停下來驗物，再以風印追擊。門前可沿用原物，或開鏡換件隨身物品。
- 法術命中半秒後才會顯示觸發的對白。燼燈或怪物開口時，遊戲會暫停，畫面只突出說話者與對白。可捏合、點暗處、按 Enter，或等對白收起後繼續。結局最多展示三件實物，確認是同一件的翻面鑑定會合併用途。
- 首次看過任一結局後，可以「再下一次地城」。二週目擊敗歸物者後，出現無名門。可比 V 或點選「推開無名門」進入。通關旗標保存在同瀏覽器的本機儲存。
- 無名門的最後一戰結束後，張掌右揮走到櫃檯。畫面會出示本輪最初拍的實物照片。捏合手指、向下移動並鬆手，就能歸還原件。燼燈張開雙臂後，張開雙掌向兩側伸展並維持約半秒，直到相擁過場開始。全程可用畫面按鈕備援。
- 鍵盤備援為 `Enter` 迎戰、`1` 至 `5` 蓄已學會的法術、`Space` 施放、`F` 使用實物、`Q`／`E` 閃避。畫面按鈕也可操作。

## 開啟即時影像辨識

在 Google AI Studio 建立一組 Gemini API 金鑰，複製 `.env.example` 為專案目錄的 `.env`，填在 `GEMINI_API_KEY=` 的等號後面，再重新執行 `npm run dev`。預設 `GEMINI_MODEL` 為 `gemini-3.5-flash-lite`。

頁首顯示「Gemini 已設定」時可以開始掃描。伺服器將取景框內單張照片或上傳的照片交給 Gemini，瀏覽器用模型回傳的用途套用戰鬥效果。連續影像和手部辨識在瀏覽器內執行，MediaPipe 不需金鑰。

[建立 Gemini API 金鑰](https://aistudio.google.com/apikey) · [Gemini API 文件](https://aistudio.google.com/api-reference/generate-content) · [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)

## 部署（Docker Compose + Cloudflare Tunnel）

正式站由兩個容器組成：`app` 就是本目錄的 `server.js`，`tunnel` 是 `cloudflared`。`cloudflared` 只用對外連線建立隧道，機器不需要開任何 inbound port，Cloudflare 負責 HTTPS。

1. Cloudflare Zero Trust → Networks → Tunnels 建立一條 tunnel，複製 token 填進 `.env` 的 `CLOUDFLARE_TUNNEL_KEY=`。`GEMINI_API_KEY` 一併填好（容器不會讀 `.env` 以外的檔案）。
2. 在 tunnel 的 Public Hostname 新增網域，Service 選 `HTTP`、URL 填 `app:4173`。
3. 執行 `docker compose up -d --build`，再看 `docker compose logs -f tunnel` 確認連線成功。日後改版同樣用這個指令重建。

```
docker compose up -d --build     # 建置並啟動
curl -s https://<你的網域>/api/status   # {"vision":true,...}
docker compose down              # 停掉，不影響 pnpm dev
```

注意事項：

- 相機需要 secure context，所以一定要走 `https://`。用手機連 `http://192.168.x.x:4173` 拿不到鏡頭權限，只有 `localhost` 例外。
- `app` 容器只拿到 `GEMINI_API_KEY` 與 `GEMINI_MODEL`；tunnel token 只給 `cloudflared`。`.env` 不會被打包進 image（見 `.dockerignore`）。
- 靜態檔目前沒有版本雜湊，Cloudflare 會快取 `.js`、`.css`、`.webp`、`.mp4`。只改前端後若看到舊檔，到 Cloudflare 後台 Purge cache。
- `/api/*` 會比對 `Origin` 與 `Host`（`server.js` 的 `readJson`）。若 tunnel 改寫了 Host，或反代沒保留它，每個 API 都會回 403「請從遊戲頁面送出資料。」。
- `docker compose up --build` 與 `pnpm dev` 互不干擾：前者跑 `0.0.0.0:4173` 的容器，後者跑 `127.0.0.1` 與 `::1` 的本機行程。
- `docker compose logs -f tunnel` 出現 `Registered tunnel connection` 才代表隧道通了。若看到 `Allow outbound QUIC traffic on port 7844`，代表該網路封了 UDP 7844，cloudflared 會自動退回 http2；連線一直重試時可在 `compose.yaml` 的 command 加上 `--protocol http2`。

## 配樂與空間音效

按右上角「開啟聲音」啟用 Web Audio。主專案的 `public/audio` 已收錄 `abyssal-alchemist-audio` 的四首立體聲循環配樂與十三個音效。章節交界交叉淡入淡出，燼燈說話、閱讀手稿和過場時配樂降低 6 dB。歸還庫的預警會依攻擊方向偏向左耳或右耳。

## 影像素材

使用內建 ImageGen 分別生成地城和透明背景角色，轉成 WebP 供遊戲載入。

### 歸還清冊

序章新增以下五張插畫，搭配既有招領室、沉鐘廳和清冊場景。

- `public/assets/intro-night-call.webp`（午夜通知）
  > A photorealistic 16:9 live-action still for the opening of an uncanny independently made psychological horror film. An empty rainy public pedestrian hallway beneath a modern civic building in Taipei at midnight, modest realistically modern Taiwan architecture, with institutional olive green ceramic walls, a graphite umbrella leaning against a concrete post, dim tired sodium illumination, rain water tracked across terrazzo wet floor, and one distant lit narrow service door at the end of the hall off center to the left. In close lower-left foreground a bare human hand with a dark grey knit cuff holding a small buzzing smartphone; the screen casts a low cold light but is blank or too soft to read, and looks like a terse notification. First person eye level. Shadows and negative space on the right for overlay narration. No faces, people beyond the player's one hand, written signs, text, menus, graphics, letterboxing or caption. Real film, skin textures, rain and old fluorescent lights, slow thriller rather than mockup.
- `public/assets/intro-double-key.webp`（兩把鑰匙）
  > Photorealistic 16:9 close insert shot, psychological horror noir, first person from a deserted late night public lost property office. On an old textured green-painted counter directly above a cream ledger with mostly blank rows are TWO almost exactly identical silver home keys, one lying on the scratched laminate desk near a paper tag and the other held just above it by the narrator's bare fingers with dark grey knit cuff. Both have the same unusual tiny nicks on the bow and a small blue rubber dot, readable silhouette. Two matching keys clearly visible in the central LEFT half. Foreground natural texture, believable low tungsten desk lamp at frame edge, strong two-key focus, shadowy institutional shelves in background. The camera acts as a real person's eyes, realistic details, restrained green-gray shadows with warm notes. No other person, caption, printed words, readable text, interface, or watermark. Use as a short in-game moving establishing still.
- `public/assets/intro-glass-double.webp`（玻璃另一側）
  > Photorealistic 16:9 practical psychological horror film image from first-person in a deserted lost-property counter after midnight. An old thick wired-glass window is in the center-left, separating the viewer from a narrow records office. On the viewer's side, a real bare hand with a dark gray knit cuff is pressed flat against the glass. On the opposite side, in the area where a mirror reflection should be, an uncanny slightly smoky silhouette with a matching dark gray sleeve holds an ordinary brass key and is already moving down away from the glass. Never show a clear face; make the wrongness subtle, realistic in-camera effects, hazy green fluorescent fixtures, one amber desk lamp reflected in glass, water droplets outside. Quiet horror through asymmetry only. Use deep black negative space to the right. No text, subtitles, UI, gore, fantasy creatures or obvious special effects.
- `public/assets/intro-downstairs.webp`（只差一階）
  > Photorealistic cinematic 16:9 first-person horror game still. A brutally ordinary modern service stairwell descends into visibly much older black stone stairs halfway down, with two lighting eras meeting, one dying cool fluorescent tube above and one deep orange glow below the stone arch. Camera looks downward from the top landing. There are two distinct pairs of believable wet footprints, one faint set approaching the stair and a second very fresh set ascending toward the camera ending abruptly at the edge of frame. Center-left composition with negative space to the right. Disturbing precisely because the camera looks as if no person ever came back up. Real architectural materials, wet concrete, grain, gentle fog. No characters or hands, UI, written signage, text or titles.
- `public/assets/intro-locked-drawers.webp`（待辨認）
  > Photorealistic live-action 16:9 close and wide-angle horror still for an original gothic thriller browser game. Perspective from a dim medieval stone records-cellar, foreground center-left a real row of old dark bronze mail slots and scarred wood filing drawers, one drawer already open, inside it lies a plain key loop and identical small paper labels without any writing. Behind the drawers at a distance, an ancient thick bronze bell rope disappears into darkness, and an unoccupied brass lantern burns at the mouth of the right passage. Tangible realistic wood scratches, period iron hardware, dust, cool damp shadows and selective warm light. Low point of view, strong uneasy centered composition. No person, creatures, writing, logo, text or UI. The protagonist is about to meet someone, but there is no visible person yet.

- `public/assets/ember-elf-warden.webp`（冷豔女精靈燼燈）
  > Photorealistic realistic first-person gothic horror game character sprite of a cold, striking adult female elf archivist known as the lantern keeper. Genuinely transparent background, isolated waist-up single figure, viewed three-quarter angled a little LEFT toward the center of the screen. Sharply defined cheekbones, pale natural realistic skin with pores and faint freckles, cool unsmiling gaze, gray-green eyes, straight dark hair, one visible sharply pointed ear, full dark hood and layered charcoal wool cloak, subtle antique bronze knotwork at the throat, both hands gloved, one holding a worn small warm brass lantern low on her left. Mysterious, austere, dignified, beautiful without glamour or stylization. Moody realistic amber edge lighting, readable face and hood on dark game backdrop. Complete hood, elbows and lantern in frame. No background, text, UI, magical overlays, wings, scenery or other characters.
- `public/assets/bell-keeper.webp`（誦名人）
  > Photorealistic creature cutout sprite for a dark-fantasy psychological horror game, isolated on genuinely transparent background. A frightening thirteen-foot hunched humanoid cathedral bell keeper bent toward camera like observing the player, fully framed in vertical composition with 6% margins. Anatomy is uncanny and believable: very long scrawny arms and knotty hands, unnaturally narrow shoulders, ash-gray desiccated skin with subtle texture and realistic pores, a womanlike elongated blank face mostly hidden inside a rusted, broken iron bell yoke (not a literal big bell head), mouth a tight seam that seems about to whisper. Draped torn almost black monastic fabric with distressed bronze tassels. Forward eye-line, strong readable silhouette and detailed modeled materials, low-key desaturated moss and aged silver with warm amber rim light, realistic photographed creature practical effect. No blood, gore, writing, props outside the body, ground, image border, title or UI.
- `public/assets/mirror-relic.webp`（新版鏡眼守衛）
  > Photorealistic cutout enemy sprite for a first-person gothic psychological horror indie game. A single terrifying floating relic called Mirror-Eye Guardian, facing camera, entire silhouette fully inside a landscape or square frame. Form an antique broken round astrolabe with flaking blackened forged iron and tarnished bronze, fragments shaped like angular ribs, centered on a huge unsettling REAL wet hazel human eye set into the broken oval slit, anatomically realistic sclera with subtle red veins and a dark pupil, weeping glass reflections within the eye only, no fluid outside. Harshly textured soot, smudged candle wax on metal, pitted edges and believable photographic lighting, muted charcoal and ochre with a thin ember rim, darkness within the openings of the broken rings. Create uncanny visual discomfort like a practical prosthetic prop photographed for a live-action horror film. Genuinely transparent background, no floor, atmosphere, backdrop, captions, UI, extra creatures, gore or blood outside the eyeball. Put the pupil near x=50%, y=45% of the silhouette image so it aligns with game visual effects.
- `public/assets/returner.webp`（歸物者）
  > Genuinely transparent-background isolated photorealistic full creature cutout for a first person dark gothic psychological horror game. One tall nightmarish archivist creature called the Returner, somewhat crouched and leaning menacingly toward viewer, silhouette like an enormous thin adult under a torn coal black archive keeper coat, face a cracked translucent parchment-skin mask with hollow eyes and the faint impression of another ordinary adult face underneath, six long anatomically modeled ash-pale hands unfurl from inside sleeves at the lower sides, each fingers clearly physically plausible, holding no object. Skin like real desiccated hands with fine veins, tendons, grime and filmic underpainting. Antique rusted bronze name tag on throat with no lettering and small thin strands of faded paper on body, central dark ribbed chest. Practical prosthetic horror photography, serious and eerie, warmer faint amber on fingers and cold green rim on coat. Entire figure within margins, vertical game sprite. No gore, blood, dismemberment, surroundings, letters, subtitles or UI.
- `public/assets/prologue-return-room.webp`（失物招領室）
  > Film still for an original psychological horror game prologue, photorealistic 16:9 landscape, no written titles or legible words. A contemporary public lost-property room at night after closing, photographed from the eye-level perspective of someone standing at the threshold. Long institutional fluorescent lights, one light failing, rain streaks on a high tiny window, orderly old shelves and wire baskets containing keys, paper cup, folded umbrella, scarf. In very close foreground two natural human hands, one holding a familiar bronze key ring, second hovering over a thin paper lost-property claim slip with smudged blank rows and one empty line where a name belongs. No faces, no other visible people, ordinary space that subtly feels wrong, muted green and charcoal with one amber desk lamp. Strong central perspective and negative space in top-right for later in-game narration, restrained realism. No text or typographical markings.
- `public/assets/prologue-belfry.webp`（沉鐘廳）
  > Photorealistic live-action dark fantasy horror landscape 16:9 game environment, an abandoned deep subterranean belfry that feels centuries older than the building above it. Massive masonry arch centered as arena, oppressive concentric blackened walls, full aged bronze bell suspended ABOVE the fight area at center-top, its two frayed ropes hanging down and tied in knots, worn wet stone path opens broadly toward it. Some mundane lost-property items hanging like talismans by equally spaced strings near the left and right periphery; old brass keys, scarf, tag, but NO legible words. Cold grey-green humidity, a few amber utility lights with natural shadows, hand-crafted practical set cinematic realism, wide eye-level composition, especially open and shadowy mid-center for a later monster sprite. Can also be a prologue still. No people creatures foreground hands, no captions, logos or UI.
- `public/assets/prologue-ledger.webp`（歸還庫）
  > A terrifying but bloodless photorealistic dark fantasy archive interior as a 16:9 landscape game environment and story still. Wide eye-level central perspective down parallel towering rows of wooden archive cabinets, so many specimen drawers disappearing behind a far central arch. Closest left foreground a narrow brass counter partly visible with a thick open dusty paper ledger that has only faint illegible lines and rows of blank paper tags. At the entrance to the central arch two opposing aged stone posts, a trace of amber light in a wall lantern and cold desaturated olive directional spill. Empty strangely symmetrical central corridor, floor reflecting dust and light, entirely creature-free and human-free, plausible detailed materials and highly realistic indie occult film look. Claustrophobic, deliberate composition, no gore, no actual lettering or words, no text overlay or UI.

### 原型素材

- `public/assets/observatory.webp`（地下觀星殿）
  > Stylized concept art environment plate for an indie dark fantasy web game, landscape 16:9. A vast subterranean Gothic observatory with blackened masonry, rows of towering pointed arches leading to one central apse, decayed bronze astrolabe details high up, tiny amber braziers at far left and right, cold grey-teal fog, bronze and umber highlights, detailed textured realistic game cinematic. Camera centered at eye level looking over a stone floor to an empty central arena. The central apse is moody and shadowy, open space for a monster sprite to be laid over it. Low-key but readable stone textures and beautiful moody perspective from foreground floor to vaulted ceiling. Restrained amber illumination and smoky charcoal, not blue neon. Pure environment with no creature or figure, no letters, no UI, no borders.
- `public/assets/mirror-warden.webp`（鏡眼守衛）
  > Stylized concept art game boss sprite, centered isolated full subject on a genuinely transparent background. A single floating Gothic mechanical guardian shaped like a large unblinking eye, citadel-like angular carapace of rough black obsidian plates and weathered antique bronze, a brilliant solitary amber iris in the middle with a vertical pupil, nested broken bronze rings with subtle etched accents, four jagged rock fins curving backwards on either side, a diamond-shaped tapered silhouette. Facing camera straight on, symmetrical, dramatic warm rim light, photographic AAA dark fantasy game materials, slightly painterly contrast. The complete silhouette is in frame, tightly fills canvas with margin, square or landscape. No pedestal, floor, background, text, framing, shadows behind it, or atmospheric fog beyond silhouette. Visible black stone texture.
- `public/assets/casting-hand.webp`（第一人稱左手）
  > Game sprite cutout for an original first-person dark fantasy browser game. One LEFT human hand with all five fingers anatomically correct, wearing a detailed close-fitting charcoal weathered leather fingerless alchemist gauntlet with small antique bronze trim and clean warm light on knuckles. First-person player own hand view, BACK of hand facing camera, the arm rises from bottom-left, fingertips point upward and a little toward top right, fingers comfortably spread, anatomically realistic, ready to cast a spell. Frame hand and short forearm together, entire silhouette fully inside frame with margins, hand is majority of image. High-quality realistic game art, charcoal, desaturated warm copper and natural skin, dark gothic dungeon palette. Genuinely transparent background, no shadow beyond the sprite, no effects, other hand, object, writing, UI or scene.
- `public/assets/holding-hand.webp`（第一人稱右手）
  > Game sprite cutout for the right hand of a first-person dark fantasy alchemist. One RIGHT human hand with a detailed close-fitting charcoal weathered leather fingerless gauntlet and small antique bronze trim and warm rim light. First-person view of the player's own hand emerging from bottom right, sporting a relaxed partially cupped palm tilted diagonally up and left, thumb and fingers slightly curled as if it could cradle a small floating object above the palm. Anatomically correct. Frame hand and short forearm together, complete silhouette inside frame with margins, hand is majority of image. Realistic game art, charcoal, desaturated warm copper and natural skin, dark gothic dungeon palette. Actual transparent background, no shadow beyond sprite, no effects, magic, item, or second hand, no writing, UI or scene.
- `public/assets/ember-elf.webp`（提燈精靈燼燈）
  > Stylized concept art character sprite for an original dark-fantasy game, on a genuinely transparent background. One mysterious adult elf archivist, calm and shrewd, three-quarter view angled slightly toward the LEFT of the image to face the center of the battlefield. Waist-up including both elbows, cloak silhouette and hood fully inside frame with margins. A deep charcoal forest wool hooded cloak over layered weathered dark leather, one clearly visible pointed ear emerging under the hood, slight mature angular face, antique brass clasps, gloved fingers holding a compact old brass lantern with a restrained warm amber glow. Balanced readable lighting, eye features and hood should remain clear on a dark dungeon background. Painterly photographic AAA fantasy game concept art, charcoal, bronze and weathered ochre, amber rim light. Human-sized character, grounded and understated. No wings, no external fog, no background, no platform, no spell effects extending beyond silhouette, no UI elements, no text, square composition or portrait. This single isolated figure will speak as an in-game narrator and tactical advisor at the right edge of the screen.
