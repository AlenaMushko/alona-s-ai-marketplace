---
type: regex
pattern: 'fastify|drizzle|vitest|\bzod\b|postgres'
flags: i
target: { source: file, path: specs/cancel-order/plan.md }
match: not_contains
---
