---
max_turns: 14
timeout_seconds: 900
allowed_tools: [Agent, Skill, Read, Glob, Grep, Write, Edit, Bash]
---
Start the agent sdd-engineering:implementer-backend with this input, then give me its result.

Mode: code
Spec: specs/cancel-order/spec.md   Plan: specs/cancel-order/plan.md   Task: T1
Files you may change: src/orders/orders.controller.ts, src/orders/orders.service.ts
Locked tests (read-only): none
Verify: none can run here, because the packages are not installed
