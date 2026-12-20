# Chris Lin — 個人生活部落格

以**北歐簡約美學（Nordic Minimalism）**打造的純靜態個人生活網站，每個主要單元皆為獨立頁面，支援日／夜間模式與 GitHub Pages 直接部署。

## 獨立頁面架構

- `index.html` — 首頁（個人簡介、統計亮點、各單元精選預覽）
- `journal.html` — 生活隨筆（分類篩選、關鍵字搜尋、文章閱讀視窗）
- `photos.html` — 生活相簿（分類篩選、全螢幕燈箱與鍵盤左右切換）
- `videos.html` — 日常影音（最新 Vlog 精選、分類篩選、支援 YouTube 與本機影片播放）
- `food-map.html` — 美食地圖（Leaflet 互動地圖、料理／城市雙重篩選、店家卡片與地圖同步定位、一鍵開啟 Google Maps）
- `about.html` — 關於我（個人理念、攝影與飲食紀錄標準、聯絡連結）

## 日後如何更新內容

所有文章、相簿、影片與美食地圖資料都集中在 `assets/js/data.js`：

1. **新增照片**：將圖片放到 `assets/images/`，並在 `data.js` 的 `photos` 陣列新增一筆資料。
2. **新增影片**：在 `data.js` 的 `videos` 陣列中填入 `youtubeId`（YouTube 網址 `v=` 後面的代碼）或本機 `videoUrl`。
3. **新增美食地標**：在 Google Maps 地點按右鍵複製經緯度，填入 `data.js` 的 `foodSpots` 陣列即可自動出現在互動地圖上。
4. **新增生活隨筆**：在 `data.js` 的 `posts` 陣列新增標題、分類、摘要與段落內容。
5. 修改完成後提交並 `git push` 至 GitHub 即可同步更新。
