# 💰 像素記帳 (Pixel Money)

![Version](https://img.shields.io/badge/version-1.6.5-facc15?style=flat-square)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)

**像素記帳 (Pixel Money)** 是一款復古像素風格的個人記帳與財務管理 Web 應用程式（PWA）。採用 **Offline-First（離線優先）** 架構，所有帳務資料皆儲存於瀏覽器本機的 IndexedDB 中，無需後端伺服器即可流暢運作，並內建**台灣電子發票雙 QR Code 掃描**與多維度統計圖表。

---

## ✨ 核心功能

- **📝 快速記帳與復古計算機**
  - 支援收入／支出紀錄、發票號碼、備註與歷史日期查帳。
  - 內建可選的彈出式像素計算機，單手操作即可完成加減乘除並直接帶入金額。
- **🧾 台灣電子發票雙 QR Code 掃描**
  - 支援相機即時掃描與相片上傳解析。
  - 結合瀏覽器原生 `BarcodeDetector` 與 `jsQR` 空間分區掃描，支援 Big5 與 UTF-8 編碼解碼，自動解析左／右雙 QR Code 品項明細與金額並寫入帳本。
- **📊 多維度統計與視覺化圖表**
  - 支援**週檢視（7 日長條圖）**與**月檢視（每日收支熱力圖日曆）**，並提供與前一期（WoW / MoM）的同期比較與收支比例條。
  - 分類圓餅圖（Doughnut Chart）聯動分類排行與色彩進度條，點擊可展開行內明細或進入完整分類明細頁。
  - 支援依關鍵字、日期區間、帳戶與分類進行全文檢索。
- **🏦 帳戶與分類管理**
  - 多帳戶餘額即時連動追蹤與啟用／停用管理。
  - 自訂收入／支出分類名稱與 Emoji 圖示（保留預設「未分類」安全機制）。
- **💾 本機資料持久化與 JSON 備份還原**
  - 使用 **Dexie.js (IndexedDB)** 儲存帳戶、分類與交易紀錄，離線亦可完整使用。
  - 支援一鍵匯出完整 JSON 備份檔，並可匯入還原（相容舊版備份格式）。
- **🌐 多語系與字型自訂**
  - 支援**繁體中文**與**English**即時切換，並提供**芫荽 (Iansui)** 與 **Zen Maru Gothic** 兩種字型選擇。
- **📲 PWA 支援與更新提醒**
  - 可安裝至桌面或手機主畫面，具備離線快取與 `ReloadPrompt` 手動版本更新通知視窗。

---

## 🛠️ 技術棧 (Tech Stack)

| 類別 | 技術 / 套件 | 說明 |
| :--- | :--- | :--- |
| **前端框架** | React 19 + TypeScript | 元件化開發與嚴格靜態型別檢查 |
| **建置工具** | Vite 7 | 快速開發伺服器與最佳化打包 |
| **樣式設計** | Tailwind CSS 3 | 響應式介面與自訂像素邊框風格 (`pixel-border`) |
| **本機資料庫** | Dexie.js 4 | IndexedDB 封裝，提供響應式與交易式資料存取 |
| **資料視覺化** | Chart.js 4 | 週收支長條圖與分類佔比圓餅圖 |
| **條碼解碼** | jsQR + BarcodeDetector | 台灣電子發票雙 QR Code 相機與圖片解碼 |
| **日期處理** | Day.js | 輕量化的日期計算與統計區間運算 |
| **PWA 支援** | vite-plugin-pwa (Workbox) | Service Worker 離線快取與 `prompt` 更新策略 |
| **CI/CD 部署** | GitHub Actions | 自動化型別檢查、建置並部署至 GitHub Pages |

---

## 📁 專案目錄結構

```text
pixel-money/
├── .github/
│   └── workflows/
│       └── deploy.yml              # GitHub Pages 自動部署工作流程
├── public/
│   ├── icon.svg                    # 向量原始圖示
│   ├── pwa-192x192.png             # PWA 圖示 (any)
│   ├── pwa-512x512.png             # PWA 圖示 (any)
│   ├── pwa-maskable-192x192.png    # PWA Maskable 圖示
│   ├── pwa-maskable-512x512.png    # PWA Maskable 圖示
│   ├── apple-touch-icon.png        # iOS 主畫面圖示
│   ├── favicon.ico                 # 網站圖示
│   └── 404.html                    # GitHub Pages SPA 路由處理
├── src/
│   ├── components/                 # 頁面與共用 UI 元件
│   │   ├── AccountsPage.tsx        # 帳戶管理頁
│   │   ├── Calculator.tsx          # 像素計算機元件
│   │   ├── CategoriesPage.tsx      # 分類管理頁
│   │   ├── CategoryDetailsPage.tsx # 分類交易明細頁
│   │   ├── ConfirmationModal.tsx   # 確認／提示對話框
│   │   ├── EditTransactionModal.tsx# 編輯交易對話框
│   │   ├── HomePage.tsx            # 首頁記帳與今日明細
│   │   ├── Navbar.tsx              # 底部導覽列
│   │   ├── ReloadPrompt.tsx        # PWA 版本更新通知元件
│   │   ├── ScanInvoicePage.tsx     # 電子發票 QR Code 掃描頁
│   │   ├── SearchPage.tsx          # 交易搜尋頁
│   │   ├── SettingsPage.tsx        # 設定與資料匯出／匯入頁
│   │   └── StatsPage.tsx           # 統計圖表與熱力圖頁
│   ├── context/                    # 全域狀態管理 (AppContext)
│   ├── db/                         # Dexie.js IndexedDB 資料庫定義
│   ├── i18n/                       # 繁體中文 / 英文多語系字典與 Context
│   ├── types/                      # TypeScript 型別與介面定義
│   ├── utils/                      # 發票解碼器與統計運算工具
│   ├── App.tsx                     # 應用程式主入口
│   ├── main.tsx                    # React 掛載入口
│   └── style.css                   # 全域樣式與像素邊框工具類
├── index.html                      # HTML 進入點
├── package.json                    # 專案相依套件與腳本
├── package-lock.json               # 鎖定檔 (CI/CD 使用 npm ci)
├── tsconfig.json                   # TypeScript 設定
└── vite.config.ts                  # Vite 與 VitePWA 設定
```

---

## 🚀 本地開發指南

### 環境需求

- **Node.js**: v20 或以上版本
- **npm**: v10 或以上版本

### 安裝與啟動

1. **複製專案**
   ```bash
   git clone https://github.com/<your-username>/pixel-money.git
   cd pixel-money
   ```

2. **安裝依賴**
   ```bash
   npm ci
   ```

3. **啟動開發伺服器**（預設運行於 `http://localhost:3000`）
   ```bash
   npm run dev
   ```

### 常用指令

| 指令 | 說明 |
| :--- | :--- |
| `npm run dev` | 啟動 Vite 開發伺服器 (`0.0.0.0:3000`) |
| `npm run typecheck` | 執行 TypeScript 靜態型別檢查 (`tsc --noEmit`) |
| `npm run build` | 執行型別檢查並建置正式版產物至 `./dist` |
| `npm run preview` | 本機預覽 `./dist` 建置結果 |

---

## 📲 PWA 與 GitHub Pages 路徑設定

- **更新機制**：`vite.config.ts` 採用 `registerType: 'prompt'`，當 Service Worker 偵測到新版本時，會透過 `src/components/ReloadPrompt.tsx` 顯示版本號（`__APP_VERSION__`）更新視窗，由使用者手動確認重載。
- **圖示與外觀**：`theme_color` 與 `background_color` 皆設定為 `#3a3a3a`，並提供 `any` 與 `maskable` 雙規格 PNG 圖示（192x192 / 512x512）。
- **子路徑自動適配**：`vite.config.ts` 中的 `getBasePath()` 會依 `BASE_PATH` 或 `GITHUB_REPOSITORY` 環境變數自動設定 Vite `base`，確保在 GitHub Pages 的 Repository 子路徑（例如 `/pixel-money/`）下資源與 PWA Manifest 皆可正常載入。

---

## ⚙️ GitHub Actions 自動部署

本專案已於 `.github/workflows/deploy.yml` 配置原生 GitHub Pages 部署流程：

1. 前往 GitHub Repository 的 **Settings → Pages**。
2. 將 **Source** 設定為 **GitHub Actions**。
3. 每當程式碼推送 (`push`) 至 `main` 分支時，將自動執行以下步驟：
   - 檢出程式碼並設定 Node.js 20（啟用 npm 快取）
   - 透過 `actions/configure-pages@v5` 取得 Pages `base_path`
   - 執行 `npm ci`、`npm run typecheck` 與 `npm run build`
   - 上傳 `./dist` 構件並透過 `actions/deploy-pages@v4` 直接發布

---

## 🤖 Google AI Studio 初始提示詞

以下為建置此類 **Vite + React + TypeScript + Tailwind CSS + PWA + GitHub Pages CI/CD** 專案時使用的 Google AI Studio 初始提示詞範本：

````markdown
## 1. 專案核心與開發規範

- **技術棧規格**: Vite + React + TypeScript + Tailwind CSS。
- **開發嚴格規範**:

  - 所有產出的檔案必須提供 **100% 完整且可直接執行的程式碼**，**絕對禁止**使用 // TODO、// 請在此實作其餘邏輯 或 /_ ... _/ 等任何簡略與佔位符。
  - **鎖定檔需求**: 必須同步產出與 package.json 完全匹配的 package-lock.json 檔案內容，以供 GitHub Actions CI/CD 自動化流程執行 npm ci 時進行精確的套件版本還原。
  - 必須具備完整的 TypeScript 類型定義 (Interfaces / Types) 與關鍵邏輯的 JSDoc 註解。
  - 介面設計請務必支援響應式 (Responsive) 與裝置旋轉自適應 (Device Orientation)。

## 2. PWA 特性與設定 (Vite PWA Plugin)

請配置 vite-plugin-pwa 並完整實作以下 PWA 功能：

### A. 基礎配置與圖示處理

- **模式設定**: registerType: 'prompt' (手動觸發版本更新)。
- **Vite PWA Manifest 圖示路徑**:

  - pwa-192x192.png (包含 purpose: "any")
  - pwa-512x512.png (包含 purpose: "any")
  - pwa-maskable-192x192.png (包含 purpose: "maskable")
  - pwa-maskable-512x512.png (包含 purpose: "maskable")

- **圖示來源檔**: 請同步提供一份設計精美的 public/icon.svg 向量圖示，作為生成上述 PNG 圖示的原始檔。
- **色彩設定**: Manifest 中需正確設定 theme_color 與 background_color。
- PWA Url 必需符合 Git Page Repo 路徑

### B. 版本更新通知元件 (ReloadPrompt)

建立當 Service Worker 偵測到新版本時顯示的 UI 提示視窗元件 (src/components/ReloadPrompt.tsx)：

- **版本號設定**: 在 vite.config.ts 的 define 中配置 **APP_VERSION**: JSON.stringify(process.env.npm_package_version || '1.0.0')。
- **顯示內容**: 呈現目前 package.json 中的版次資訊，例如：「發現新版本 v${**APP_VERSION**}，是否立即更新？」。
- **互動邏輯**:

  - **「更新」按鈕**: 點擊後呼叫 updateServiceWorker(true) 進行強制重載。
  - **「關閉」按鈕**: 隱藏提示視窗。

## 3. GitHub Actions 原生自動部署 (CI/CD)

請生成適用於 GitHub Pages **Source: GitHub Actions** 設定模式的 .github/workflows/deploy.yml 檔案：

- **觸發事件**: 推送 (push) 至 main 分支。
- **權限宣告**: 必須包含 permissions: contents: read, pages: write, id-token: write。
- **併發控制**: 配置 concurrency 避免多次 commit 產生部署衝突。
- **工作流程步驟**:

  1.  **Checkout**: 使用 actions/checkout@v4 檢出程式碼，並設定 persist-credentials: false 關閉憑證殘留。
  2.  **Setup Node**: 使用 actions/setup-node@v4 設定 Node.js (v20) 並啟用 npm 依賴快取。
  3.  **Build**: 執行 npm ci（須依賴專案提供的 package-lock.json）、npm run typecheck 與 npm run build。
  4.  **Setup Pages**: 使用 actions/configure-pages@v5。
  5.  **Upload Artifact**: 使用 actions/upload-pages-artifact@v3 將打包產物 ./dist 上傳為 Pages 構件。
  6.  **Deploy**: 使用官方 actions/deploy-pages@v4 直接部署至 GitHub Pages（無需建立 gh-pages 分支）。
````

---

## 📄 授權條款

本專案採用 [MIT License](./LICENSE) 授權條款釋出。
