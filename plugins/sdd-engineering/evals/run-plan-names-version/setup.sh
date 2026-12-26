#!/usr/bin/env bash
set -euo pipefail
mkdir -p specs/discount src test
cat > package.json <<'EOF'
{ "name": "shop", "version": "9.9.9", "type": "module", "scripts": { "test": "node --test" } }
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
Status: draft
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
git init -q
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -qm base
