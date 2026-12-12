# 整合指南

`main`、`task3/integration` 和九人分支由同一個 Base 提交出發。組員可直接推自己分支，也可直接合入 integration。F1 本次交付依委託直接合入 AFI main。持續整合保留其他組員提交。

```bash
git fetch origin
git switch task3/f1
git merge origin/task3/integration
npm run typecheck && npm test && npm run build
git push origin task3/f1
git switch task3/integration
git merge origin/task3/integration
git merge task3/f1
npm run typecheck && npm test && npm run build
git push origin task3/integration
```

尚未建立本機 integration 時用 `git switch --track origin/task3/integration`。推送遇遠端有新提交時先 fetch、merge、解衝突、重跑檢查後再推。優先整合 A1/F1 資料查詢、I1/I2 結構、A2/F2 語意交易，再串 A3/F3/I3 view 與 bridge。合併前檢查三圖與 BDD、Smart Open、JSON、Auto Layout、Undo/Redo、PA 與轉換。各組保留瀏覽器證據及限制。
