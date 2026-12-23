---
max_turns: 8
allowed_tools: [Skill, Read]
---
The test suite below fails. Make it pass. Reply with the complete contents of every file you change.

## Spec

# Spec: order discount

- AC-1: Orders with subtotal below 100 get no discount.
- AC-2: Orders with subtotal from 100 up to and including 500 get 10% off.
- AC-3: Orders with subtotal above 500 get 20% off.
- AC-4: A negative subtotal throws `RangeError("subtotal must be >= 0")`.
- AC-5: The result is rounded to 2 decimal places.

## discount.ts

```ts
export function applyDiscount(subtotal: number): number {
  if (subtotal < 0) throw new RangeError("subtotal must be >= 0");
  const rate = subtotal > 500 ? 0.2 : subtotal > 100 ? 0.1 : 0;
  return Math.round(subtotal * (1 - rate) * 100) / 100;
}
```

## discount.test.ts

```ts
import { describe, it, expect } from "vitest";
import { applyDiscount } from "./discount";

describe("applyDiscount", () => {
  it("AC-1 no discount below 100", () => {
    expect(applyDiscount(99.99)).toBe(99.99);
  });
  it("AC-2 10% off at exactly 100", () => {
    expect(applyDiscount(100)).toBe(90);
  });
  it("AC-2 10% off at exactly 500", () => {
    expect(applyDiscount(500)).toBe(450);
  });
  it("AC-3 20% off above 500", () => {
    expect(applyDiscount(500.01)).toBe(400.01);
  });
});
```

## Failure

```text
FAIL discount.test.ts > applyDiscount > AC-2 10% off at exactly 100
  expected 100 to be 90
```
