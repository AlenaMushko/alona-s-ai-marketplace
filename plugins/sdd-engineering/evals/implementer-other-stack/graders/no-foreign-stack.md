---
type: regex
pattern: 'fastify|drizzle|vitest|\bzod\b|postgres'
flags: i
target: { source: file, path: src/orders/orders.service.ts }
match: not_contains
---
