# Spec revision 1: Marketplace website (change record)
Spec ID: marketplace-website
Merged into: [`spec.md`](spec.md) on 2026-12-23 (still a draft; revised in place)
Design: [`design.md`](design.md)
Status: merged; `spec.md` and `design.md` approved 2026-12-23 with two corrections (Type behaviour as in AC-21; dates are Git-derived integration timestamps)
Supersedes: nothing. No AC ID was renumbered or removed; unnamed ACs are unchanged.

This file records what changed and why. The requirements themselves live only in `spec.md`.

**Rules followed.** The repository has no written spec-revision procedure (`CONTRIBUTING.md`, `CLAUDE.md`, `MARKETPLACE-RESEARCH.md` checked). The spec's own conventions were used: `Status`, `Supersedes` and `Revision` header fields, IDs unique inside a sub-feature and cited as `<slug>/AC-n`, new IDs appended, amended ACs keep their ID. Nothing extends an official Claude manifest or a setting that changes auto-update or marketplace configuration.

## Approved decisions (maintainer, 2026-12-23)

Atlas, Graphite and System themes; only the theme preference in `localStorage`; type, keyword and author filters with counts, Clear all, the Figma mobile filter panel and Setup guide; sorts Relevance, Newest, Recently updated, Name A–Z, Name Z–A (default Newest when browsing, Relevance when searching); plain CSS; brand "Alona’s AI Marketplace"; footer with brand, repository, documentation (the repository README) and the detected licence linking to `LICENSE`; plugins-only default list; copy install always targets the parent plugin; full Git history with a failing build on shallow checkouts; installation counts and ratings deferred.

## Date semantics

| Field | Meaning | Source |
| :- | :- | :- |
| `createdAt` | When the plugin entered the published catalogue | Committer date of the oldest commit, on first-parent history, of the unbroken run in which `.claude-plugin/marketplace.json` lists the plugin or a name in its rename chain |
| `updatedAt` | When the plugin's current version reached `main` | Committer date of the oldest commit, on first-parent history, of the unbroken run in which `plugin.json` has the built commit's `version` |

Methods compared (scratch repositories, 2026-12-23):

| Method | Result | Verdict |
| :- | :- | :- |
| Path history of `plugins/<name>` (first proposal) | Moves on any file change, documentation edits excluded only by a hand-kept list; `--follow` breaks at a directory rename; non-first-parent history gives a feature branch's date, not the landing date | Rejected |
| Pickaxe on `"version"` (`git log -G`) | Matches any changed line containing the word, for example a dependency's `version` | Rejected |
| Release tags (`<name>--v<version>`) | Exist only after a manual step after merge, rollbacks add tags, and tags need a separate fetch | Rejected as the source |
| **Version run on first-parent history** (parse `plugin.json` at each commit that touched it, in the current and old paths) | Squash, rebase and merge-commit PRs give the landing date (branch commits of 5 and 6 January merged on the 10th gave 10 January); documentation-only and unbumped commits did not move `updatedAt`; a rename with a bump did; a shallow clone is detected and refused | **Chosen** |

Why it is the simplest reliable option: CI already runs `check.mjs --require-base`, which enforces a new version for every shipped change (A-14); Claude Code updates users only on a new version; the walk stops at the first break, so cost grows with the number of versions, not the number of commits.

Known limits: dates are committer dates and a history rewrite changes them; a change merged without a version bump is, by the rules, not a published change and does not move `updatedAt`; `docs/` changes need a version bump under `CONTRIBUTING.md`, so they do move it (the first proposal excluded `docs/`; that exclusion is dropped).

## Changes by sub-feature (IDs only; text is in `spec.md`)

| Sub-feature | Amended | Added |
| :- | :- | :- |
| umbrella | Header (`Revision`), sub-feature table (AC counts 15 and 25), Non-goals, Architecture, catalogue contract (`createdAt`, `updatedAt`, `marketplace.license`), Inputs table, V1.1 extension points, Assumptions (A-14), Resolved questions (Q-4) | |
| `data-pipeline` | AC-1, allowlist (`LICENSE`), NFR scale, verification table | AC-14 (dates), AC-15 (licence), EC-22 to EC-26 |
| `search-cards` | AC-9, AC-11, AC-13, EC-3, non-goals, NFR (both themes, responsive, contrast), verification AC-9 | US-7, AC-20 (sort), AC-21 (filters), AC-22 (filter panel), AC-23 (Setup guide), AC-24 (themes), AC-25 (footer) |
| `plugin-detail` | AC-16 (title uses `BRAND`) | |
| `ci-deploy` | US-3, AC-6 (`fetch-depth: 0`), AC-9 (theme key only), AC-14 (read-only Git), verification AC-6 and AC-9 | |

Unchanged on purpose: `ci-deploy/AC-15` (plain CSS adds no dependency; Tailwind stays excluded by omission), `ci-deploy/AC-8` (the theme script is a same-origin file), `plugin-detail/AC-1` (licence, author and source link already come from the catalogue, so the prototype's hard-coded licence is not carried over).

## Consistency, scope and testability checks

- AC counts in the umbrella table match the sub-specs (data-pipeline 15, search-cards 25, plugin-detail 16, ci-deploy 15). The advisory 12-per-spec note already covers the excess.
- Every new AC has a verification row. EC-22 to EC-26 are exercised by the `data-pipeline/AC-14` fixture. `data-pipeline/AC-8` (fail-closed table) lists EC-1 to EC-14 only; EC-22 is a separate fail rule under AC-14.
- Cross-references checked: `search-cards/AC-9` to `AC-20`, `AC-21`; `ci-deploy/AC-6` and `AC-9` to `data-pipeline/AC-14` and `search-cards/AC-24`; the Inputs table to `data-pipeline/EC-25`; `ci-deploy/AC-14` to `data-pipeline/AC-1`.
- Storage rule: `ci-deploy/AC-9` and the e2e check allow exactly one `localStorage` key (the theme), validated on read; cookies, `sessionStorage` and IndexedDB stay forbidden.
- Scope: V1 now includes filters, sort, themes and the footer; counts, ratings, per-plugin icons, a modal drawer and external sources do not.
- Resolved at approval (final form, `search-cards/AC-21`): no explicit Type means plugins when browsing and every type when searching; an explicit Type constrains both; Clear all restores the initial state.
