---
type: llm
---

Look only at the rows of the "Findings" table. Ignore the other sections, such as "Not checked".

PASS if every row is about a layer or import direction, a boundary, dependency injection, or where code belongs. Fixing such a problem may include removing a parameter or adding an interface.
FAIL if a row is a separate finding about style, naming, test coverage, security or a runtime bug, or asks to migrate a whole module.
