# Examples — onion-architecture

Bad → good pairs for the rules in [SKILL.md](SKILL.md). Code is shortened to the part that matters.
The examples use an order service with Fastify, Zod and Drizzle. The rules are the same for other tools.
`@acme/contracts` stands for the project's shared contracts.

---

## 1. Query in a route → route + service + repository (§6, §8)

**Bad**: the handler queries the database, aggregates and maps rows.

```ts
import { and, eq, inArray, sql } from 'drizzle-orm';
import * as t from '../../db/schema.js';

app.get('/customers/:id/orders', { schema: { params: IdParams } }, async (req): Promise<OrderSummary[]> => {
  const { tenantId } = await getContext(container, req);
  // … 100+ lines: select customer, sync payments, latest shipment per order …
  const refunds = await container.db
    .select({ orderId: t.refunds.orderId, total: sql<number | null>`sum(${t.refunds.amount})` })
    .from(t.refunds)
    .where(and(inArray(t.refunds.orderId, orderIds), eq(t.refunds.tenantId, tenantId)))
    .groupBy(t.refunds.orderId);
  return rows.map((r) => ({ id: r.id, number: r.number, /* … */ refunded: refundByOrder.get(r.id) ?? 0 }));
});
```

**Good**: each layer does one job.

```ts
// modules/orders/routes.ts: presentation + module composition root
export default async function ordersRoutes(appBase: FastifyInstance) {
  const app = appBase.withTypeProvider<ZodTypeProvider>();
  const { container } = app;
  const service = new OrdersService({
    orders: new OrdersRepository(container.db),
    payments: container.payments,
  });

  app.get('/customers/:id/orders', { schema: { params: IdParams } }, async (req): Promise<OrderSummary[]> => {
    const ctx = await getContext(container, req);
    return service.listForCustomer(ctx, req.params.id);
  });
}
```

```ts
// modules/orders/ports.ts: application, feature-only port
import type { OrderSummary } from '@acme/contracts';

export interface OrderStore {
  listForCustomer(tenantId: string, customerId: string): Promise<OrderSummary[]>;
  sumRefunds(tenantId: string, orderIds: string[]): Promise<Map<string, number>>;
}
```

```ts
// modules/orders/service.ts: application, no ORM, no web framework
import type { OrderSummary } from '@acme/contracts';
import type { PaymentGateway } from '../../application/ports/payment-gateway.js';
import type { RequestContext } from '../../application/request-context.js';
import type { OrderStore } from './ports.js';

export interface OrdersServiceDeps {
  orders: OrderStore;
  payments: PaymentGateway;
}

export class OrdersService {
  constructor(private readonly deps: OrdersServiceDeps) {}

  async listForCustomer(ctx: RequestContext, customerId: string): Promise<OrderSummary[]> {
    const orders = await this.deps.orders.listForCustomer(ctx.tenantId, customerId);
    const refunds = await this.deps.orders.sumRefunds(ctx.tenantId, orders.map((order) => order.id));
    return orders.map((order) => ({ ...order, refunded: refunds.get(order.id) ?? 0 }));
  }
}
```

```ts
// modules/orders/repository.ts: infrastructure, the only file that sees rows
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { OrderSummary } from '@acme/contracts';
import type { Db } from '../../db/client.js';
import type { OrderRow } from '../../db/rows.js';
import * as t from '../../db/schema.js';
import type { OrderStore } from './ports.js';

export class OrdersRepository implements OrderStore {
  constructor(private readonly db: Db) {}

  async sumRefunds(tenantId: string, orderIds: string[]) {
    const totals = new Map<string, number>();
    if (orderIds.length === 0) return totals;
    const rows = await this.db
      .select({ orderId: t.refunds.orderId, total: sql<number>`sum(${t.refunds.amount})`.mapWith(Number) })
      .from(t.refunds)
      .where(and(inArray(t.refunds.orderId, orderIds), eq(t.refunds.tenantId, tenantId)))
      .groupBy(t.refunds.orderId);
    for (const row of rows) totals.set(row.orderId, row.total);
    return totals;
  }

  // listForCustomer(...) selects OrderRow[] and maps each with toOrderSummary()
}

/** Row → contract mapping lives at the repository boundary. */
function toOrderSummary(row: OrderRow): OrderSummary {
  return { id: row.id, number: row.number, /* … */ placedAt: row.placedAt.toISOString() };
}
```

---

## 2. Service locator → explicit deps (§10)

**Bad**:

```ts
export class InvoiceService {
  constructor(private container: Container) {
    this.repo = new InvoiceRepository(container.db); // builds its own infrastructure
    this.customers = container.customersRepo;
  }
  // later: this.container.mailer, this.container.payments, this.container.events …
}
```

You can't tell what it depends on without reading every method, and a unit test needs a whole container.

**Good**:

```ts
export interface InvoiceServiceDeps {
  invoices: InvoiceStore;        // feature port
  customers: CustomerDirectory;  // app-wide port (src/application/ports/customer-directory.ts)
  mailer: Mailer;
  events: EventSink;             // publishes events, transport-agnostic
}

export class InvoiceService {
  constructor(private readonly deps: InvoiceServiceDeps) {}
}
```

Wiring stays in the composition root (module wiring or the container).

---

## 3. Row types leaking into application (§7, §8)

**Bad**:

```ts
// service.ts
import type { CustomerRow } from '../../db/rows.js';
function billingEmail(customer: CustomerRow) { return customer.billing_email ?? customer.email; }
```

**Good**: the repository returns the contract type, and the service uses it as a type only.

```ts
// service.ts
import type { Customer } from '@acme/contracts';
function billingEmail(customer: Customer) { return customer.billingEmail ?? customer.email; }
```

No parallel `CustomerEntity` type: the contract already describes it.

---

## 4. Domain stays pure (§2, §7)

**Bad**: a domain rule parses with a runtime schema and reads the clock.

```ts
// domain.ts
import { InvoiceSchema } from '@acme/contracts';
export function isOverdue(input: unknown) {
  const invoice = InvoiceSchema.parse(input);       // parsing belongs to the boundary
  return Date.now() > invoice.dueAt.getTime();      // hidden input: the clock
}
```

**Good**: typed input, time passed in.

```ts
import type { InvoiceStatus } from '@acme/contracts';
export function isOverdue(status: InvoiceStatus, dueAt: Date, now: Date): boolean {
  return status === 'open' && now.getTime() > dueAt.getTime();
}
```

`import type` and `z.infer<…>` types are fine in domain code. `z.object`, `.parse` and `.safeParse` are not.

---

## 5. Multi-table write → UnitOfWork port (§8)

**Bad**: the service opens the transaction on the raw DB.

```ts
await this.container.db.transaction(async (tx) => {
  await tx.insert(t.orders).values(order);
  await tx.insert(t.orderLines).values(lines);
});
```

**Good**:

```ts
// modules/orders/ports.ts (application)
export interface OrderTx {
  orders: OrderWriter;
  lines: OrderLineWriter;
}
export interface OrderUnitOfWork {
  run<T>(work: (tx: OrderTx) => Promise<T>): Promise<T>;
}

// modules/orders/service.ts (application)
await this.deps.uow.run(async ({ orders, lines }) => {
  const id = await orders.insert(tenantId, order);
  await lines.insertMany(tenantId, id, order.lines);
});

// modules/orders/repository/uow.ts (infrastructure)
export class DrizzleOrderUnitOfWork implements OrderUnitOfWork {
  constructor(private readonly db: Db) {}
  run<T>(work: (tx: OrderTx) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) =>
      work({ orders: new OrderRepo(tx), lines: new OrderLineRepo(tx) }),
    );
  }
}
```

Repositories accept either `Db` or the transaction handle, so the same class works inside and outside a transaction.
A single-statement write needs none of this.

---

## 6. New external system → port + adapter + fake (§5, §9)

Say a feature needs chat notifications.

```ts
// src/application/ports/notifier.ts  (≥2 modules will use it; otherwise modules/<m>/ports.ts)
export interface Notifier {
  notifyOrderShipped(input: { orderUrl: string; carrier: string | null }): Promise<void>;
}

// src/adapters/notifier/slack.ts  (infrastructure: the only place the SDK is imported)
import { WebClient } from '@slack/web-api';
import type { Notifier } from '../../application/ports/notifier.js';
import { ExternalServiceError } from '../../platform/errors.js';

export class SlackNotifier implements Notifier {
  constructor(private readonly client: WebClient, private readonly channel: string) {}
  async notifyOrderShipped({ orderUrl, carrier }: { orderUrl: string; carrier: string | null }) {
    try {
      await this.client.chat.postMessage({ channel: this.channel, text: `Shipped (${carrier ?? '—'}): ${orderUrl}` });
    } catch (err) {
      throw new ExternalServiceError('Slack notification failed', { cause: err });
    }
  }
}

// src/adapters/mocks.ts
export class FakeNotifier implements Notifier {
  sent: Array<{ orderUrl: string; carrier: string | null }> = [];
  async notifyOrderShipped(input: { orderUrl: string; carrier: string | null }) { this.sent.push(input); }
}

// The container creates WebClient with a token from config or a secrets port, never process.env in the adapter.
```

---

## 7. Port declared in the adapter → port in the consumer (§5)

**Bad**: the interface lives next to its implementation, and the adapter imports a feature constant.

```ts
// src/adapters/geocoder/index.ts
import { SUPPORTED_COUNTRIES } from '../../modules/delivery/constants.js'; // outer → feature
export interface Geocoder { locate(address: string): Promise<Point | null>; }
export class HttpGeocoder implements Geocoder { /* … */ }
```

**Good**:

```ts
// modules/delivery/ports.ts (application of the consumer)
export interface Geocoder {
  locate(address: string, countries: readonly string[]): Promise<Point | null>;
}

// src/adapters/geocoder/index.ts
import type { Geocoder, Point } from '../../modules/delivery/ports.js'; // importing a PORT file is allowed
export class HttpGeocoder implements Geocoder { /* … */ }
```

An adapter may import the **port file** it implements. It must never import a module's service,
repository, constants or helpers.

---

## 8. Application test with fakes (§12)

```ts
// modules/orders/service.test.ts: unit, no database
import { expect, it } from 'vitest';
import { OrdersService } from './service.js';
import type { OrderStore } from './ports.js';

const store: OrderStore = {
  listForCustomer: async () => [{ id: 'o1', number: 1 /* … */ } as OrderSummary],
  sumRefunds: async () => new Map([['o1', 25]]),
};

it('adds the refunded amount to each order', async () => {
  const service = new OrdersService({ orders: store, payments: new FakePaymentGateway() });
  const [order] = await service.listForCustomer({ tenantId: 't', userId: 'u' }, 'c1');
  // the refund total of order o1 is 25
  expect(order.refunded).toBe(25);
});
```

`OrdersRepository.sumRefunds` gets its own integration test against a real database.

---

## 9. Lite module → growing a layer (§3)

```
# small module: flat
modules/settings/
  routes.ts
  service.ts
  repository.ts
  constants.ts

# infrastructure grew to 3 files → only that layer becomes a folder
modules/orders/
  routes.ts
  service.ts
  fulfilment.ts
  ports.ts
  repository/
    order.repo.ts
    shipment.repo.ts
    uow.ts
```

Don't create `domain/` or `http/` just because `repository/` exists.

---

## 10. dependency-cruiser rules (optional enforcement, §13)

The full config is [templates/dependency-cruiser.example.cjs](templates/dependency-cruiser.example.cjs).
Add it only when the task asks for enforcement. The core idea is one `forbidden` rule per
inward-only violation:

```js
const pkg = (...names) => `node_modules/(${names.join('|')})/`; // unanchored: also matches pnpm's .pnpm/… paths
const REPOSITORY = '^src/modules/[^/]+/(repository\\.ts|repository/|[^/]+\\.repo\\.ts)';

{
  name: 'no-orm-outside-repositories',
  severity: 'error',
  from: { path: '^src/modules/', pathNot: REPOSITORY },
  to: { path: [pkg('drizzle-orm', 'postgres'), '^src/db/(schema|client|rows)\\.ts$'], dependencyTypesNot: ['type-only'] },
},
{
  name: 'no-sdk-outside-adapters',
  severity: 'error',
  from: { path: '^src/', pathNot: '^src/adapters/' },
  to: { path: pkg('stripe', '@slack/web-api', 'openai') },
},
```

Two traps:
- dependency-cruiser rejects regexes it considers unsafe (nested quantifiers such as
  `(\.pnpm/[^/]+/node_modules/)?`) with "has an unsafe regular expression. Bailing out."
  Keep the patterns flat.
- `import type` edges only show up with `tsPreCompilationDeps: true`. That's how
  `dependencyTypesNot: ['type-only']` lets domain code use `import type` from the contracts.
