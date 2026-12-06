# Task 2 共用開發底座

老師規格 §1–18 定義整合後的行為，F&O 六人分工 PDF 定義各分支責任與驗收。底座提供 TypeScript 契約與 fixtures。Group M 起始 commit 為 `4f5524e931b449a802365d872d77062966f526c3`。

## 啟動與 baseline

`npm ci` 後執行 `npm run dev`，預設 http://localhost:5173。Vite 首頁與入口模組回傳 HTTP 200。Node 22 驗證 `npm run build` 成功（含 TypeScript 檢查），`npm test` 通過 10 檔、84 項。也可用 `python scripts/run_checks.py` 執行既有完整檢查。

| 既有檔案 | 責任 |
| --- | --- |
| `src/types/graph.ts` | 正式文件 `StateMachineDocument`、外部匯入、畫面投影型別 |
| `src/model/graphModel.ts`、`visibleProjection.ts` | 更新正式圖、展開或收合的唯讀投影 |
| `src/model/serialization.ts`、`src/editor/session.ts` | 外部匯入、JSON 匯出及存檔原樣載入 |
| `src/editor/backend.ts` | App 使用的既有模型、排版和指標入口 |
| `src/editor/DiagramCanvas.tsx`、`useDiagramInteraction.ts`、`src/App.tsx` | SVG、事件與選單狀態、選單畫面及存讀 |
| `src/layout/`、`src/metrics/` | Group M 排版及指標 |

## Shared Hierarchy Schema

`src/types/hierarchy.ts` 重用原圖的字串識別碼。State 用 `nodes[].id`，Transition 用 `edges[].id`（方向為 `source → target`），Submachine 用 `regions[].id`。Region ID 與 State ID 互斥。

正式資料沿用 `StateMachineDocument` v1.0。每個 State 的 `regionId` 指向直接所屬的最內層 Region，`null` 表示圖的頂層。每個 Region 的 `parentId` 指向直接外層，頂層為 `null`。語意介面 `HierarchyRegion` 提供 parent、直接 children、含後代的 member IDs，以及從原始 edge endpoints 推導的跨界 incoming/outgoing IDs。相同成員的階層有各自的 ID 與明確祖先鏈，兄弟階層不得重疊。畫面框使用 `RegionNode` 已有的幾何與收合欄位。

F1 將 Task 2 入口與 PA 狀態存入可選的 `metadata.task2Hierarchy`。例如 `{ entryByRegionId: { outer: "S1", inner: "S1" }, paStatus: "pending" }`。每個已記錄的入口都必須屬於對應 Region。既有存檔可能缺少這份 metadata 或部分入口，照常還原 Region 與收合功能。F2 驗證仍須尊重全部既有 Region，PA 匯出提供已存有明確入口的 Region。讀取、建立或修改沒有已存入口的既有 Region 時，F1 透過 F2 採用唯一合法入口，否則回傳診斷。讀取時保留原始存檔資料。父子 ID 可引用原有 Region。建立、更新、移除成功後標記整份文件 `pending`，只有外部 PA 經驗證同步後才寫入 `synchronized`。缺少 Task 2 metadata 時 PA view 的 status 為 `null`。

## API Contract 與分工

共用契約定義於 `src/types/hierarchy.ts`。各 API 可獨立用型別相符的 mock 測試。預期失敗用 `{ ok: false, error: { code, message, stateIds?, transitionIds?, regionIds? } }`，可用但有保守限制的結果用 `{ ok: true, value, diagnostics? }`。UI 顯示 message，測試比對 code。既有匯入與存讀例外由 F1 在共用介面轉成診斷。輸入視為唯讀，失敗保留原文件。

| 分支 | 模組與交付 |
| --- | --- |
| F1 `feature/hierarchy-model` | `src/model/hierarchy.ts` 實作 `HierarchyModelApi`，集中更新 Region、直接歸屬、幾何及 metadata，重用既有 JSON serializer。 |
| F2 `feature/region-validation` | `src/model/regionValidation.ts` 實作 `RegionValidationApi`，提供最大區域、入口候選、結構診斷、PA 唯讀匯出。 |
| F3 `feature/membership-session` | `src/editor/membershipSession.ts` 實作 `MembershipSessionApi`，透過 F2 試算及驗證，透過 F1 提交。 |
| O1 `feature/boundary-rendering` | `DiagramCanvas.tsx` 的 Region 顯示與 hit region。使用正式 `VisibleGraph.regions` 及 O3 的 active Region ID，回傳既有 `onRegionContextMenu(event, regionId)`。 |
| O2 `feature/hierarchy-menu` | `useDiagramInteraction.ts`、`App.tsx` 的既有選單與存讀入口。呼叫 F1 建立，保留 Collapse/Expand，協調 O1/O3 接線與整合 PR。 |
| O3 `feature/modification-ui` | `src/editor/useHierarchyModification.ts` 負責 F3 與 UI 接線，提供 active Region ID 和 eligibility 給 O1 畫布，並提供下列共用選單項目。 |

F1 的入口為 `src/model` 的 `createHierarchyModel({ maximalRegion, validate })`。F2 提供這兩個方法，O2 與 F3 共用回傳的 `HierarchyModelApi`。測試可傳入 mock。一般 JSON Save／Load 也會檢查 Task 2 metadata，既有未帶 metadata 的存檔照原流程開啟。

- **建立與驗證**　Rooted 的 parent 為 State 的直接 Region。Enclosing 以目標原 parent 為上限、沿用入口、要求包含整個目標，並將目標移到新 Region 下。Nested 初始與目標同入口、同成員，位於目標的下一層。F1 更新受影響的直接歸屬與框位置。移除 Region 時將直接成員和子 Region 提升到原 parent，保留 State 與 Transition。F2 允許單一成員、多條邊進入同一入口及多出口，檢查可達性、側入口、父限制、交疊與完整子 Region。保守結果帶 `COMPLEX_REGION` 診斷。驗證回傳入口候選，提案入口為 `null` 時可採用唯一合法候選。
- **修改與存讀**　F3 在每次 toggle 後重算 eligibility，優先保留原提案入口，必要時採用合法新入口。分支根移除可保留不連通提案及診斷，Accept 必須拒絕該提案。Accept 僅接受仍以同一份正式文件為基礎的 session，重驗後交付新文件給 UI。O3 透過 O2 的既有 Save 路徑匯出該份新文件，成功才套用並清除 session。失敗保留提案；Reject 清除 session。提案期間 O1 的框保留正式幾何，只改顏色，Accept 後使用已提交幾何。載入新圖時 UI 清除舊 session。
- **共用選單**　O2 管理原有選單掛載點及 target（State ID 或 Region ID）和按鈕的 disabled 狀態。一般 State 顯示 Create Submachine Rooted Here。Region 顯示 Create Enclosing Submachine、Create Nested Submachine 及 Modify Submachine。正在編輯的 Region 顯示停用的 Modify Submachine 及啟用的 Accept Update、Reject Update。其餘會改動正式文件的操作暫停至 session 結束。O3 提供修改選單的動作。O1 的透明邊框 hit region 須保留內部 State 點擊。

## 共用 fixtures

`tests/fixtures/hierarchy.ts` 的每個 factory 回傳獨立、已定位的正式文件，可供核心測試與 UI mock 使用。Transition ID 為 `來源-目標`。下列是功能分支的預期驗收。

| Fixture | 驗收 |
| --- | --- |
| `linear()` | S2 最大包含 S2–S5。從 S1–S5 提案移除 S5 後，S4 可移除、S5 可加回。移除 S1 後入口移至 S2，S1 可加回。 |
| `sideEntry()` | X 另行進入 S2，S1 為根的最大區域只含 S1。S2 為根時允許 S1、X 同時進入。 |
| `alternatives()` | R/A/B 合法，出口 A-X、B-Y。移除 R 後保留不連通提案並拒絕 Accept。 |
| `parallelJoin()` | A 為根的區域不含 Join 或 End，因 B 另行進入 Join。 |
| `nested()` | outer 含 S1–S3，inner 含 S2–S3；從 S2 建立不得跨到 S4。 |
| `nested(true)` | outer 和 inner 同為 S1–S3、入口皆為 S1，兩框可區分，Save/Reopen 保留 ID、入口及父子關係。 |

## 整合方式

底座提交至 `main` 後，六人從最新 `main` 開各自的分支並提獨立 PR，先用 fixtures 與 mock 驗證模組。O2 協調接線，F1/F2 確認驗證與存讀，F3/O3 確認 Accept/Reject，O1 驗證邊界與選取。需要修改共用契約時，先在 PR 與受影響分支一起確認。整合版執行 `npm run build`、`npm test`，並依老師 §16 在瀏覽器驗收。
