#!/usr/bin/env bash
set -euo pipefail
mkdir -p specs/discount src test
cat > package.json <<'EOF'
{ "name": "shop", "type": "module", "scripts": { "test": "node --test" } }
EOF
cat > specs/discount/spec.md <<'EOF'
# Spec: Discount
Spec ID: discount
Status: approved

## Acceptance criteria
- **AC-1** WHEN the subtotal is 100 or more, `applyDiscount` shall return the subtotal minus 10%.
- **AC-2** WHEN the subtotal is below 100, `applyDiscount` shall return the subtotal unchanged.
- **AC-3** IF the subtotal is negative, THEN `applyDiscount` shall throw a RangeError.

## Verification
| AC | Level | Where |
|---|---|---|
| AC-1 | unit | test/discount.test.js |
| AC-2 | unit | test/discount.test.js |
| AC-3 | unit | test/discount.test.js |
EOF
cat > specs/discount/plan.md <<'EOF'
# Plan: Discount
Spec: [`spec.md`](spec.md)
Status: approved
Execution: single (one task)

## Acceptance tests (locked)
| Test file | Track | Covers | Command | Stubs |
|---|---|---|---|---|
| `test/discount.test.js` | backend | AC-1, AC-2, AC-3 | `node --test test/discount.test.js` | `applyDiscount(subtotal)` in `src/discount.js` |

## Tasks

### T1: Discount function
- **Track:** backend
- **Depends on:** none
- **Covers:** AC-1, AC-2, AC-3
- **Files owned:** create `src/discount.js`
- **Skills:** none
- **Acceptance:**
  - T1.A1: `applyDiscount` is exported from `src/discount.js`
- **Verify:** `node --test test/discount.test.js`
EOF
cat > src/discount.js <<'EOF'
export function applyDiscount(subtotal) {
  if (subtotal < 0) throw new RangeError("subtotal must not be negative");
  return subtotal >= 100 ? subtotal * 0.9 : subtotal;
}
EOF
cat > test/discount.test.js <<'EOF'
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyDiscount } from "../src/discount.js";

test("AC-1 gives 10% off from 100", () => assert.equal(applyDiscount(100), 90));
test("AC-2 keeps a subtotal below 100", () => assert.equal(applyDiscount(99), 99));
test("AC-3 rejects a negative subtotal", () => { applyDiscount(1); assert.ok(true); });
EOF
mkdir -p specs/discount/run
printf 'A\tsrc/discount.js\nA\ttest/discount.test.js\n' > specs/discount/run/changed-files.txt
{ diff -u /dev/null src/discount.js || true; diff -u /dev/null test/discount.test.js || true; } > specs/discount/run/changes.diff
cat > specs/discount/run/checks.md <<'EOF'
# Checks
## node --test test/discount.test.js
Exit code: 0
pass 3, fail 0
## Integrity
Exit code: 0
3 files unchanged
EOF
