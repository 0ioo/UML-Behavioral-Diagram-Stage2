# Task 6 — Groups B and C

## Project documents / 專案文件

Save Project downloads a `uml-behavioral-project` v1 JSON containing State Machine, Sequence, Activity, BDD and IOD snapshots and the active diagram. Open File (Smart) accepts project files and individual diagram JSON files. Older three-diagram project files remain supported; BDD and IOD are left unchanged when absent. All included snapshots are prepared before restoration.

專案儲存包含五種圖表及目前分頁，保留圖表位置、模型識別碼及原有參照資料。舊版三圖表專案仍可開啟，缺少的 BDD、IOD 不會被覆蓋。

## Verification / 驗收

- `npm ci`
- `npm run dev`
- Import individual diagrams using Open File (Smart), edit their layouts, save a project, reload and reopen it. Verify all five diagrams and the active tab.
- `npm test` — unit tests including project document validation.
- `npm run build` — typecheck and production build.
- `npm install --no-save --package-lock=false playwright-core` — optional browser test dependency.
- `node tests/browser/task6-project.mjs` — browser regression against the production build, using Microsoft Edge by default. Set `O3_BROWSER_CHANNEL=chrome` for Chrome.
