# 平行開發

```bash
git clone https://github.com/yyyunx/AFI-Hierarchy-Consolidation.git
cd AFI-Hierarchy-Consolidation
git switch --track origin/task3/f1
npm ci
npm run dev
```

將 `f1` 改為自己的代號。Node 版本及原應用操作見根目錄 README。Windows 可用 Edge 執行瀏覽器腳本，準備方式見 [BASELINE-TESTS.md](BASELINE-TESTS.md)。

1. 讀 [責任表](WORK-ASSIGNMENTS.md) 和 [API](API-CONTRACTS.md)，先在自己檔案完成單元測試。
2. 使用 `tests/shared/hierarchy/fixtures.ts` 的空層／三層資料，或在個人測試檔建立 native fixtures。用 `mocks.ts` 配好其他成員依賴的成功及失敗結果。`npm test -- tests/shared/hierarchy` 可快速跑共用測試。
3. 使用既有圖種的編輯、儲存與匯入入口進行串接。測試成功、拒絕、取消及舊文件，確認圖種專屬語意。
4. 以小而明確的 commit 提交個人分支，例如 `feat(task3-f1): add hierarchy query indexes`。依 [整合指南](INTEGRATION-GUIDE.md) 整合。
