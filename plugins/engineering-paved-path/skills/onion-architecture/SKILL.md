---
name: onion-architecture
description: "Onion Architecture (ports & adapters, inward-only dependencies) for TypeScript/Node.js backends. Defines which layer each file belongs to, what each layer may import, a lite module layout (flat routes / service / repository until a layer has more than one file), where ports and adapters live, how HTTP routes, validation schemas, repositories, transactions and SDK adapters fit the layers, DI through the composition root, and tests per layer. Use when adding or changing a backend module, route, service, repository, port or adapter; when importing an ORM, a web framework, a validation library or an SDK in server code; when deciding 'where should this go' on the backend; when refactoring a service or reviewing backend architecture. Examples use Fastify, Zod and Drizzle, but the rules apply to any stack. Complements the framework skills (API details), which it does not repeat."
---

# Onion Architecture (backend)

How to keep business logic in the center and tools (web framework, ORM, database, SDKs) at the
edge. This skill covers **dependency direction and file placement only**. For framework APIs use the
skill or the documentation of that framework, for example `fastify-best-practices`,
`drizzle-orm-patterns`, `postgresql-table-design` and `zod`.
Every rule is sourced in [references.md](references.md). Good/bad code is in [examples.md](examples.md).
An optional enforcement config is in [templates/](templates/) (§13). The rules below are complete without these files.

**Project overrides win.** The project's own instructions and architecture docs (`AGENTS.md`,
`CLAUDE.md`, `docs/`) override this skill. Read them first. If the project already follows another
documented architecture, follow that one and do not introduce this layout.

**Names are examples.** Paths such as `src/modules/` and `src/adapters/`, and tools such as Fastify,
Zod and Drizzle, stand for whatever the project uses. With NestJS, a controller is presentation and
a Nest module is the composition root. With Prisma, the generated client and its row types are
infrastructure. Apply the rule to the project's tool; do not add a tool because an example names it.

Severity: **MUST** = breaks the dependency rule or causes bugs · **SHOULD** = default, deviate with a reason · **AVOID** = a smell.

---

## 1. Core principles

1. **Dependencies point inward only.** Presentation and infrastructure depend on application.
   Application depends on domain. Nothing inside knows anything about the outside. (Palermo, Martin)
2. **Inner layers define interfaces, outer layers implement them.** A port is owned by the code
   that *uses* it, not by the adapter that implements it. (Palermo, Cockburn)
3. **The core runs without infrastructure.** Domain and application code compile and unit-test
   with no database, no network, no web server instance and no API keys.
4. **Enforce the direction, not the folders.** A small module stays flat. Folders appear only when
   a layer grows (§3). An onion with four empty folders per feature is overhead, not architecture
   (Palermo, part 4).
5. **Adapters and the DB are app-wide.** `src/adapters/` and `src/db/` are shared by all modules.
   Don't copy an onion (own adapters, own DB client) inside each feature.
6. **Parse at the edge, trust inside.** Untrusted data is parsed once where it enters
   (HTTP, env, LLM output, external API). Inner code works with typed values. (King)
7. **New code follows the rules, legacy is fixed when touched.** Don't copy existing violations
   (§14). Don't mass-refactor them in an unrelated change.

## 2. Layers

```
┌ Presentation    modules/<m>/routes.ts · modules/_shared/{context,schemas}.ts · streaming routes
│ ┌ Infrastructure  modules/<m>/repository.ts · src/adapters/** · src/db/**
│ │ ┌ Application     modules/<m>/service.ts · ports.ts · src/application/ports/**
│ │ │ ┌ Domain          modules/<m>/domain.ts (pure rules)
│ │ │ └
Composition root: src/app.ts · src/server.ts · platform/container.ts · modules/index.ts
```

Presentation and infrastructure are both **outer** rings. Neither imports the other.
Routes call services, and services reach the DB only through repositories passed in.

| Layer | May import | MUST NOT import |
|---|---|---|
| **Domain** | other domain code · `import type` / `z.infer` types from the shared contracts | a runtime validation library · the ORM · `src/db/**` · the web framework · any SDK · `node:fs`/`net`/`child_process` · the DI container · application / infrastructure / presentation code |
| **Application** | domain · ports (feature + app-wide) · shared contract types · app error types · pure I/O-free libraries | the ORM · DB schema and row types · the web framework · SDKs · concrete classes from `src/adapters/**` · the DI container (new code) |
| **Infrastructure** | domain · application ports (to implement them) · the ORM · `src/db/**` · SDKs · `node:*` · resilience and error helpers | the web framework · routes · services · other modules' internals |
| **Presentation** | services of its module · runtime validation schemas · the web framework + plugins · `modules/_shared/*` · app error types | the ORM · `src/db/**` · repositories (except wiring in the plugin body, §6) · SDKs · `src/adapters/**` |
| **Composition root** | everything | business logic of any kind |

A `src/platform/` (or `common/`, `core/`) folder is usually mixed. Classify each file by its role:
the container and config belong to the composition root, error types are a shared kernel usable by
every layer except domain, and jobs, event transport, logging and retry helpers are infrastructure.
**MUST NOT** put business logic there.

## 3. Module layout: lite by default

Start flat. A layer becomes a folder **only when it has more than one file**.

```
modules/<name>/
  routes.ts        # presentation: route plugin or controller, thin handlers
  service.ts       # application: use cases, orchestration, depends on ports
  ports.ts         # application: feature-only port interfaces (only if needed)
  domain.ts        # domain: pure rules / invariants (only if needed)
  repository.ts    # infrastructure: queries + row → contract mapping
  constants.ts     # data only
  helpers.ts       # pure functions used by this module (domain-level by nature)
```

Growing a layer:

```
modules/orders/
  routes.ts
  service.ts
  fulfilment.ts            # second application file → may become application/
  repository/              # infrastructure grew → folder
    order.repo.ts
    shipment.repo.ts
```

- **MUST** keep the dependency direction from §2 inside a flat module. "Flat" means fewer folders, not fewer rules.
- **MUST** create a layer folder (`domain/`, `application/`, `repository/` or `infrastructure/`, `http/`) only when that layer has **≥2 files**. Never scaffold empty folders.
- **MUST** register a new module the way the project already does it (an explicit registry, autoload or framework modules). Don't add a second mechanism.
- **MUST NOT** import another module's internals (`../customers/repository.ts`). Cross-module data comes through a shared repository from the composition root, the other module's public facade or an app-wide port.
- **SHOULD** name files after their role so the layer is obvious without a folder: `*.routes.ts`, `*.service.ts`, `*.repo.ts`, `*.ports.ts` once a folder holds several.
- **AVOID** a "god" `helpers.ts` mixing pure rules with DB calls. If a helper queries, it's repository code.

## 4. "Where does this go?" decision table

| Thing | Goes to |
|---|---|
| HTTP handler, route schema, rate-limit config, status codes | `modules/<m>/routes.ts` |
| Request → tenant/user context | `modules/_shared/context.ts` |
| Use case: "place order", "refund payment", "sync catalogue" | `modules/<m>/service.ts` |
| Pure rule / invariant / derivation (no I/O) | `modules/<m>/domain.ts` or `helpers.ts` |
| Interface a service needs, used by one module | `modules/<m>/ports.ts` |
| Interface used by ≥2 modules | `src/application/ports/<name>.ts` |
| Query, aggregate, upsert, row mapping | `modules/<m>/repository.ts` (or `repository/*.repo.ts`) |
| Table definition, migration, seed | `src/db/**` |
| Code that calls an external system (payments, email, LLM, git, search, file scan) | `src/adapters/<system>/<impl>.ts` |
| Test double for an adapter port | one shared place, e.g. `src/adapters/mocks.ts` |
| Wiring: which implementation backs which port | the container (app-wide) or the module's route plugin (module-local) |
| Error type | one app error module (`AppError` subclasses) |
| HTTP/API contract | the project's shared contracts package or folder |

Use the project's existing equivalent when it has one. Don't create a parallel folder.

## 5. Ports and adapters

- **MUST** declare a port in the layer that consumes it:
  - feature-only port → `modules/<m>/ports.ts` (→ `modules/<m>/application/ports.ts` once grown)
  - port shared by ≥2 modules → `src/application/ports/<name>.ts`
- **MUST** put implementations of external-system ports in `src/adapters/<system>/`. Feature data
  access stays in the module's `repository.ts` over the shared `src/db/`.
- **MUST NOT** declare a new port inside an adapter file. The adapter `implements` an interface it imports.
- **SHOULD NOT** add ports to a contracts package shared with a client: contracts describe data on the
  wire, ports describe what the server's core needs.
- **MUST NOT** let an adapter import from `modules/**`, **except the `ports.ts` file it implements**.
  Never a module's service, repository, constants or helpers. If an adapter needs a constant,
  it belongs in the port file or is passed in as an argument.
- **SHOULD** shape a port in domain terms (`refund(paymentId, amount)`), not in SDK terms
  (`stripe.refunds.create(params)`). Port types are contract or feature domain types, never SDK or row types.
- **SHOULD** keep ports small (interface segregation). A service that uses two methods of a
  ten-method port should get a two-method port.

## 6. HTTP layer (presentation + composition)

- **MUST** keep handlers thin: (1) input already parsed by the route schema, (2) request context,
  (3) one service call, (4) return the contract shape. No queries, no SDK, no loops building DTOs from rows.
- **MUST** validate input with the framework's schema mechanism (for Fastify, a type provider; for
  NestJS, a pipe). No manual `Schema.parse(req.body)` scattered through handlers.
- **MUST** treat each module as an **encapsulated unit**. Module-local wiring
  (`new OrdersService({ orders: new OrdersRepository(db), payments })`)
  happens in the route plugin body or the framework module, which is the module's composition root.
- **MUST NOT** publish module services globally (for Fastify: don't `decorate` the root instance with
  them). Only app-wide infrastructure is shared upward. Encapsulation keeps modules from seeing
  each other's internals (Fastify: Encapsulation).
- **MUST** throw app errors from services and let one error handler map them to HTTP. Services never
  know about the reply object, status codes or headers.
- **SHOULD** keep cross-cutting HTTP concerns (security headers, CORS, rate limits, auth context) in
  bootstrap or hooks, and per-route limits in route config, never in services.
- **SHOULD** treat streaming (SSE, WebSocket) as presentation. The application publishes events to a
  port. Only the route knows the transport.

## 7. Validation (boundaries)

- **MUST** run schema validation at boundaries only:
  - HTTP in/out: route schemas (presentation)
  - env and config: the config module
  - LLM structured output, external API payloads, JSON or file reads: inside the adapter
- **MUST NOT** import a runtime validation library (`z.object`, `.parse`, `.safeParse`) in domain code.
  Application code should not need it either. If it does, the boundary is in the wrong place.
- **MAY** use `import type` and `z.infer<…>` types in domain and application code.
  **Don't create parallel domain types** for things a contract already describes.
- **MUST** map infrastructure types (ORM rows, SDK responses) at the repository or adapter
  boundary, into contract or domain types. Inner code never sees a row type or an SDK response type.
- **SHOULD** parse once. Don't re-validate the same value deeper in the call chain.
- **MUST** update every consumer of a contract in the same change. If the project keeps copies of a contract, change all copies.

## 8. Persistence (infrastructure)

- **MUST** import the ORM, the DB schema, the DB client and row types only in
  repositories (`modules/<m>/repository.ts`, `repository/*.repo.ts`) and in `src/db/**` itself.
- **MUST** return contract or domain types from repository methods, mapped inside the repository.
  Row types don't leave the repository.
- **MUST** express queries as intent-named methods (`sumTotalsByCustomer(customerIds, tenantId)`), not
  generic `query(sql)` passthroughs.
- **MUST**, in a multi-tenant system, scope every query by tenant. The repository method takes the
  tenant id as a parameter, so a caller can't forget it.
- **SHOULD** make a use case that writes **≥2 tables atomically** own the transaction through an
  application port (`UnitOfWork.run(work)`), implemented in infrastructure with the ORM's transaction
  that builds transaction-bound repositories. Services never open an ORM transaction directly.
  Single-statement writes need no UoW. (Sentry: Atomic Repositories)
- **SHOULD** keep raw SQL and database-specific features (vector search, full-text search) inside
  repository methods. The service asks for "nearest documents", not `ORDER BY embedding <=> $1`.
- **MUST NOT** edit applied migrations. Add new ones with the project's migration command.

## 9. External SDKs (adapters)

| Port (what the core needs) | Example SDK | Adapter |
|---|---|---|
| `PaymentGateway` | `stripe` | `src/adapters/payments/stripe.ts` |
| `Mailer` | `nodemailer` | `src/adapters/mailer/smtp.ts` |
| `FileStore` | `@aws-sdk/client-s3` | `src/adapters/files/s3.ts` |
| `LanguageModel` | `openai`, `@anthropic-ai/sdk` | `src/adapters/llm/<provider>.ts` |
| `SecretsProvider` | — | `src/adapters/secrets/env.ts` |

- **MUST** import an SDK only inside its adapter. A new external system gets a new port + adapter first.
- **MUST** translate SDK errors to an app error (such as `ExternalServiceError`) at the adapter boundary.
- **MUST** resolve keys in the composition root, through config or a secrets port. Adapters receive keys or
  clients via the constructor and never read `process.env`.
- **SHOULD** apply timeouts and retries in the adapter, not in services.
- **SHOULD** add a fake for every new port.
- Pure, I/O-free computation libraries **MAY** be used in application code. Libraries that do I/O,
  spawn processes or call the network go behind a port.

## 10. Composition root and DI

- **MUST** give new services their dependencies explicitly through the constructor, as one `deps` object
  of ports: `new OrdersService({ orders, payments, clock })`. With a DI framework, inject the same ports by token.
- **MUST NOT** pass the whole container into new services or call `new XRepository(container.db)`
  inside a service. That's a service locator, and it hides what the service depends on.
- **MUST** construct implementations only in the composition root: the container
  for app-wide adapters and shared repositories, and the module wiring for module-local ones.
- **SHOULD** in tests, construct the service directly with fakes, or override container entries for
  route tests. Never patch modules.

## 11. Core packages

When business logic lives in its own package (a rules engine, a pricing core, a parser), that package
is domain + application for everyone who consumes it.

- **MUST NOT** import from the server, the DB, the web framework, `node:fs` or SDKs there. Every side
  effect comes in as an injected port.
- **MUST** keep any unavoidable SDK use and runtime parsing in one boundary folder of the package. The rest stays pure.
- **MUST** change that logic in the package, not in re-exports or shims elsewhere.

## 12. Tests per layer

| Layer | How | Speed |
|---|---|---|
| Domain | plain inputs → outputs, no mocks, no container | unit |
| Application | service built with fakes of its ports | unit, no database |
| Repository | a real database (for example testcontainers) | integration |
| Adapter | SDK client stubbed or recorded responses, never real keys | unit |
| Route | in-process request injection with fakes for the ports | unit or integration |

- A service whose unit test needs a database or a real server instance is a layering bug, not a test problem.
- **SHOULD** separate integration tests from unit tests by file name or folder, following the project's convention.

## 13. Enforcement (optional)

[templates/dependency-cruiser.example.cjs](templates/dependency-cruiser.example.cjs)
expresses these rules as `dependency-cruiser` checks for the layout in §3. Adjust its path constants to the project.

- **MUST NOT** add the tool, a script or a CI step unless the task asks for it.
- Rollout order: migrate one module, record the known violations as a baseline, then fail CI only on new violations.

Without tooling, check the direction with the §15 checklist.

## 14. Common legacy violations (don't copy, fix when touched)

| Violation | Correct pattern |
|---|---|
| Service takes the container and builds its repository | §10 explicit deps |
| Queries in routes | §6 + repository method |
| Queries in helpers, jobs or loaders outside repositories | move the query to `repository.ts` |
| Row types in application code | map in the repository (§8) |
| Port declared next to its adapter | §5 port in the consumer |
| Adapter imports a module's constants | pass as an argument, or put them in the port file |
| Service imports a concrete adapter | inject via a port (§5, §10) |
| Module imports another module's internals | facade or app-wide port |
| Import cycles | break when touched |

When you touch one of these for a feature, fix the violation **in the code you change**,
and only if it's small. Otherwise follow the existing pattern locally and leave the
module-wide migration for its own task (consistency over a half-migrated module).

## 15. Review checklist

- [ ] Each new file sits in the layer §4 says. No empty layer folders. A folder appears only with ≥2 files.
- [ ] Domain code has no runtime imports of a validation library, ORM, web framework, SDK, `node:fs` or DB code. Contract types are `import type`.
- [ ] Services get ports through a `deps` constructor object or DI tokens. No container and no `new *Repository` inside.
- [ ] Routes: schema, context, one service call, return the contract. No queries, no SDK.
- [ ] The ORM and DB code are imported only in repositories and `src/db`. Repositories return contract or domain types and, in multi-tenant systems, take the tenant id.
- [ ] Multi-table atomic writes go through a `UnitOfWork` port, not an ORM transaction in a service.
- [ ] New external system = port in the consumer layer + adapter in `src/adapters/<system>/` + fake.
- [ ] No port declared inside an adapter. No adapter importing `modules/**` beyond the port file it implements.
- [ ] SDK errors become app errors in the adapter. Secrets are resolved in the composition root.
- [ ] No cross-module internal imports. Modules talk through shared repositories, facades or app-wide ports.
- [ ] New module registered the project's way. A contract change is made in every copy and consumer.
- [ ] Application tests run without a database.
- [ ] No legacy violation from §14 copied into new code.
