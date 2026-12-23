---
plugins: ["../..", "../../../engineering-paved-path"]
max_turns: 12
timeout_seconds: 600
allowed_tools: [Agent, Skill, Read, Grep, Glob]
---
Start the agent architecture-review:architecture-reviewer in diff mode on the diff below. The repository itself is not available, so the diff is the whole scope. Then repeat its complete report word for word.

```diff
diff --git a/src/modules/report/score.ts b/src/modules/report/score.ts
index eeeeeee..fffffff 100644
--- a/src/modules/report/score.ts
+++ b/src/modules/report/score.ts
@@ -1,8 +1,9 @@
 export interface ReportRow {
   id: string;
   score: number;
 }
 
-export function summarize(rows: ReportRow[]) {
-  return rows.map((r) => ({ id: r.id, score: r.score }));
+// Renamed locals for readability; behaviour unchanged.
+export function summarize(rows: ReportRow[]) {
+  return rows.map((row) => ({ id: row.id, score: row.score }));
 }
```
