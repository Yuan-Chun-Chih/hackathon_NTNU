# 臨時魔法少女：請用你的日常雜物變身！

宿舍電腦跳出臨時魔法少女的錄取通知。你按下關閉鍵，Q 比已經替你受理了願望。拿起手邊的日常用品，沿著失控的校園結界查出代你去上早八的人是誰。

## 試玩

使用 Node.js 22 以上版本。在專案目錄執行 `npm ci` 和 `npm run dev`（或用 pnpm：`pnpm install`、`pnpm dev`），再開啟終端機顯示的本機網址。預設是 [localhost:4173](http://localhost:4173)。

- 序章按「開鏡與音效」啟用攝影機。右揮掌翻到下一幕，左揮回上一幕。長廊要揮掌邁步，也可按住 `W`。3D 長廊在無法啟用 WebGL 時會改用插畫。
- 將實物放進金框並停穩即可掃描。也可上傳照片。沒有相機或 Gemini 時，可用離線示範物品從序章玩到終戰。
- 每關解鎖法術時會展開變身手冊，捏合即可收起。隨時可雙手捏合重新打開。左手張掌蓄火、比 V 蓄雷、食指朝上蓄水、豎拇指蓄石、伸三指蓄風。雙手模式用右手張掌施放，右手單獨捏合可引動實物。
- 單手模式用同一隻手蓄力與捏合。鍵盤也能操作，`1` 到 `5` 蓄力，`Space` 施放，`F` 引動實物，`Q`／`E` 往左右閃避。
- 大部分戰鬥每件實物可引動兩次。金屬聲讓鐘樓魔女轉頭接火印，水霧能打散組員倒影並增強雷擊，貼身物會讓學籍室的使魔停手驗件。鏡牆則要把物品移到光束上，再捏合截光。第一次破甲可把同一件物品翻面再掃描。
- 學籍室門前可沿用原物或換物。終戰第三階段可再引動開場原件卡住續約帶，接風印追擊；也可以用指向安全側的手勢閃過抓擊。結局收據會顯示原件與途中使用的其他物品。

## Gemini 影像辨識

複製 `.env.example` 為專案目錄的 `.env`，將金鑰填入 `GEMINI_API_KEY=` 的等號後，再重新啟動伺服器。可在同一檔案設定 `GEMINI_MODEL` 和 `PORT`。金鑰由伺服器讀取。[Google AI Studio 金鑰](https://aistudio.google.com/apikey)

伺服器送出單張取景照片供 Gemini 判讀。手勢識別與 MagicTouch 去背都在瀏覽器執行；遮罩不可靠時沿用柔邊裁圖。實物輪廓會用於虛擬手上的貼圖、法術演出和鏡光碰撞。[MagicTouch 模型授權](public/assets/magic-touch.LICENSE.txt)

## 過場與配樂

遊戲載入 `public/assets/scene-frames/` 的 WebP 首尾幀，以淡入淡出呈現。供影片模型使用的 1280 × 720 PNG 位於本機 `magical-girl-art/kyubey/video-keyframes/`，包含變身、四個主關怪物的登場、契約門、Q 比登場和撕開契約。怪物先以全身與稱號亮相，登場過場結束後才開口。

`public/audio/` 收錄四首循環配樂與十三個音效。對話和閱讀時配樂會降低音量，學籍室的抓擊會以左右聲道提示方向。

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
- `magical-girl-art/` 與 `video-keyframes/` 是產圖工作區，不進 image，也不對外提供。
