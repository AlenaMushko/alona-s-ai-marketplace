# Changelog

This plugin follows [Semantic Versioning](https://semver.org). Renaming the agent, removing an input or mode, or changing the verdict words is a major change.

## 1.0.0

First release: the read-only agent `architecture-reviewer`, adapted from [`dev-digest`](https://github.com/AlenaMushko/dev-digest) at commit `c53fa16`.

- Rules come from the request, then the project, then the skills of `engineering-paved-path`, instead of a fixed list for one project.
- The severity definitions are part of the agent.
