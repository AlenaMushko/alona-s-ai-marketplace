---
plugins: ["../..", "../../../engineering-paved-path"]
max_turns: 12
timeout_seconds: 600
allowed_tools: [Agent, Skill, Read, Grep, Glob]
---
Start the agent architecture-review:architecture-reviewer in diff mode. Give it the rules and the diff below exactly as they are. The repository itself is not available. Then repeat its complete report word for word.

Rules of the project (docs/architecture.md):

- This service uses the active record pattern. Controllers call model classes directly.
- There are no repositories or service classes.
- Models never import from `app/controllers`.

```diff
diff --git a/app/controllers/invoices.ts b/app/controllers/invoices.ts
new file mode 100644
--- /dev/null
+++ b/app/controllers/invoices.ts
@@ -0,0 +1,6 @@
+import { Invoice } from "../models/invoice.js";
+
+export async function index(request, response) {
+  const invoices = await Invoice.where({ customerId: request.params.id });
+  response.json(invoices);
+}
diff --git a/app/models/invoice.ts b/app/models/invoice.ts
--- a/app/models/invoice.ts
+++ b/app/models/invoice.ts
@@ -1,3 +1,4 @@
 import { Model } from "../lib/model.js";
+import { currentPage } from "../controllers/pagination.js";
 
 export class Invoice extends Model {}
```
