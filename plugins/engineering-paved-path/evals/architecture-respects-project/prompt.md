---
max_turns: 8
allowed_tools: [Skill, Read]
---
Our backend is NestJS with Prisma. A controller method currently calls `this.prisma.order.findMany(...)`, sums refunds in a loop and returns the rows. How should I split this, and which file does each part go in? Follow onion architecture. Keep it short.
