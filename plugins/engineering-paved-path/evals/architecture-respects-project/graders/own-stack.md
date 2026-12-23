---
type: llm
---

PASS if the answer keeps NestJS and Prisma, leaves only request handling in the controller, puts the use case in a service, and puts the Prisma query behind a repository that maps rows.
FAIL if it tells the user to use Fastify, Drizzle or Zod, or leaves the Prisma query in the controller or the service.
