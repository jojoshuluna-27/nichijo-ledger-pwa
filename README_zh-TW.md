# 日常帳｜My Little Ledger

日式手帳風格的個人記帳 PWA。使用原生 HTML、CSS、JavaScript 製作，無建置步驟、無付費素材、無付費 API、無自建伺服器或雲端資料庫。

## 線上使用

部署完成後，網站會由 GitHub Pages 提供 HTTPS。使用者可在手機或電腦瀏覽器開啟，並依瀏覽器支援情況安裝為 PWA。

## 本機試用

1. 在此資料夾執行 `python -m http.server 8000`。
2. 開啟 `http://localhost:8000`。

## 自動部署到 GitHub Pages

本專案已附 GitHub Actions 工作流程：`.github/workflows/deploy.yml`。

1. 到 repository 的 **Settings → Pages**，將 **Build and deployment → Source** 設為 **GitHub Actions**。
2. 推送至 `main` 分支，或在 **Actions** 頁面手動執行 `Deploy PWA to GitHub Pages`。
3. 網站網址：<https://jojoshuluna-27.github.io/nichijo-ledger-pwa/>。

## 功能

- 收入／支出紀錄：日期、項目、類別、金額；可新增、編輯、刪除。
- 月結餘及累計存款，負結餘會扣減累計存款。
- 存款目標、達成率與進度條。
- 近六個月收支長條圖、收入／支出分類圓餅圖、存款累積曲線與每月結餘圖。
- 關鍵字、收支類型、類別與日期區間查詢。
- CSV 匯入／匯出、JSON 備份／還原。
- PWA 離線快取及安裝提示。

## 資料與隱私

- 帳本資料與存款目標只儲存在使用者目前瀏覽器的 Local Storage，不會上傳至網站或 GitHub。
- 不同使用者的瀏覽器資料彼此獨立；不同裝置不會自動同步。
- 清除瀏覽器網站資料可能使本機資料消失，請定期匯出 JSON 備份。
- **請勿將個人帳本匯出檔、真實收支資料、密碼或 Token 提交到公開 repository。**

## 專案檔案

- `index.html`：頁面結構與互動介面
- `styles.css`：日式手帳視覺與 RWD 樣式
- `app.js`：記帳邏輯、統計、圖表及本機儲存
- `manifest.webmanifest`：PWA 設定
- `sw.js`：離線快取
- `icons/`：應用程式圖示
- `.github/workflows/deploy.yml`：GitHub Pages 自動部署流程
