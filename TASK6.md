# Task 6 — Groups B and C

Base revision / 基準版本: `fb863a23c889b526361fe18676b678b5d6852847` (Stage 2, includes Group C PR #7)

## 中文

### 執行與驗收

1. 解壓縮後，在有 `package.json` 的資料夾執行 `npm ci`，接著執行 `npm run dev`。開啟終端機顯示的網址。
2. 點上方 **Open File (Smart)**，依序匯入 State Machine、Sequence、Activity 各一個舊 JSON。Smart Open 會自動切換到對應分頁。
3. 在其中一張圖拖動節點。按 **Save Project** 下載 `behavioral-diagrams.project.json`，再重新整理頁面。
4. 用 **Open File (Smart)** 選擇專案 JSON 並確認開啟。切換三個分頁，確認圖表、手動版面、行程代數資料和原有參照都有保留。

### 格式和整合

- 專案格式為 `uml-behavioral-project` v1，每種行為圖有一個固定欄位，使用該編輯器既有的存檔結構。狀態圖保留 `modelId`，循序圖保留 `diagramId`，各圖維持自己的元件 ID。狀態圖的參照定義隨專案保存，並在重開時還原。
- 目前跟隨 Stage 2 的工作區設計，每種行為圖各有一個位置。BDD 繼續用單張圖的存檔與匯入功能。
- 整合到既有 clone 時，先切到自己的分支，並確認基準版本。將壓縮包內的 `Task6.patch` 解壓到 clone 外，再在 clone 根目錄執行 `git apply --check path/to/Task6.patch`。檢查通過後執行 `git apply path/to/Task6.patch`。

## English

### Run and verify

1. Extract the ZIP. In the directory containing `package.json`, run `npm ci` and `npm run dev`, then open the URL shown in the terminal.
2. Use **Open File (Smart)** to import one existing State Machine, Sequence, and Activity JSON file. The app selects the appropriate editor for each file.
3. Drag a node, click **Save Project** to download `behavioral-diagrams.project.json`, and refresh the page.
4. Open the project with **Open File (Smart)** and confirm. Check that all three diagrams, manual layout, process-algebra data, and existing references are preserved.

### Format and integration

- The `uml-behavioral-project` v1 format uses a fixed slot for each behavioral editor and embeds its existing saved-document format. The State Machine `modelId`, Sequence `diagramId`, and diagram-local element IDs are preserved. State Machine reference definitions travel in the project file and are restored on open.
- The project follows the Stage 2 workspace structure with one slot for each behavioral diagram type. BDD continues to use its individual save and import controls.
- To integrate into an existing clone, switch to a feature branch and check the base revision. Extract `Task6.patch` outside the clone. From the clone root, run `git apply --check path/to/Task6.patch`, then run `git apply path/to/Task6.patch` if the check passes.

## Tests / 測試

- `npm test` runs the Vitest suite.
- `npm run build` runs type checking and produces the Vite build.
- `node tests/browser/task6-project.mjs` runs the browser round-trip check against that build. It uses `playwright-core` (install with `npm install --no-save --package-lock=false playwright-core`) and Microsoft Edge by default. Set `O3_BROWSER_CHANNEL=chrome` to use Chrome.
