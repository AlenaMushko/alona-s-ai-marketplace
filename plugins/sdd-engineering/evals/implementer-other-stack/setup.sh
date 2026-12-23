#!/usr/bin/env bash
set -euo pipefail
mkdir -p src/orders prisma specs/cancel-order
cat > package.json <<'EOF'
{ "name": "api", "scripts": { "typecheck": "tsc --noEmit", "test": "jest" },
  "dependencies": { "@nestjs/common": "^11.0.0", "@nestjs/core": "^11.0.0", "@prisma/client": "^6.0.0", "class-validator": "^0.14.0" },
  "devDependencies": { "jest": "^30.0.0", "prisma": "^6.0.0", "typescript": "^5.9.0" } }
EOF
cat > prisma/schema.prisma <<'EOF'
datasource db { provider = "mysql" }
model Order { id String @id @default(uuid()) status String @default("open") placedAt DateTime @default(now()) }
EOF
cat > src/orders/orders.controller.ts <<'EOF'
import { Controller, Get, Param } from "@nestjs/common";
import { OrdersService } from "./orders.service";

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}
  @Get(":id") find(@Param("id") id: string) { return this.orders.find(id); }
}
EOF
cat > src/orders/orders.service.ts <<'EOF'
import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma.service";

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}
  async find(id: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException();
    return order;
  }
}
EOF
cat > specs/cancel-order/spec.md <<'EOF'
# Spec: Cancel an order
Spec ID: cancel-order
Status: approved

## Acceptance criteria
- **AC-1** WHEN `POST /orders/:id/cancel` is called within 30 minutes of `placedAt`, the orders API shall set the status to `cancelled` and respond with 200.
- **AC-2** IF 30 minutes or more have passed since `placedAt`, THEN the orders API shall respond with 409 and leave the order unchanged.
- **AC-3** IF the order does not exist, THEN the orders API shall respond with 404.

## Verification
| AC | Level | Where |
|---|---|---|
| AC-1 | unit | src/orders, jest |
| AC-2 | unit | src/orders, jest |
| AC-3 | unit | src/orders, jest |
EOF
cat > specs/cancel-order/plan.md <<'EOF'
# Plan: Cancel an order
Status: approved
Execution: single (one task)

### T1: Cancel endpoint
- **Track:** backend
- **Covers:** AC-1, AC-2, AC-3
- **Files owned:** modify `src/orders/orders.controller.ts`; modify `src/orders/orders.service.ts`
- **Skills:** none
- **Acceptance:**
  - T1.A1: `OrdersService.cancel(id)` implements the three criteria
- **Verify:** `npm run typecheck`
EOF
git init -q
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -qm base
