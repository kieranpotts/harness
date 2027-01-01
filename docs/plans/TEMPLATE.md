# Plan title, eg. "Install bundled roles with role-switcher"

- **Authors** — Your Name [@your-github-handle], ...
- **Created** — YYYY-MM-DD
- **Last updated** — YYYY-MM-DD
- **Plan PR** — #...

## Status

DRAFT | PLANNED | IN PROGRESS | DONE | ABANDONED

## References

- **Implements** — Link to the proposal in `docs/specs/<slug>/README.md` or
  the relevant requirement in `docs/specs/SPECIFICATION.md`.

- **Informed by** — Link to the relevant ADRs in `docs/decisions/`.

## Summary

What will a Pi user be able to do when this plan is complete? Give a command
or a short interaction that demonstrates the result.

## Scope

Name the affected extensions, bundled roles, and installer changes. State
which existing workflows must remain unchanged.

## Approach

Explain the order of the changes and how you will verify each step. Consider
both a fresh installation and a user updating an existing Pi setup.

## Task breakdown

Replace the examples with tasks and links to their issues or pull requests.
Keep task IDs stable and update the graph when dependencies change.

| ID  | Task                                         | Tracker | Depends on |
| --- | -------------------------------------------- | ------- | ---------- |
| T01 | Define when to install bundled roles         | #NN     | —          |
| T02 | Update the installer to preserve user roles  | #NN     | T01        |
| T03 | Document how role updates work               | #NN     | T01        |
| T04 | Verify fresh installs and updates            | #NN     | T02, T03   |

## Dependency graph

```mermaid
graph LR
  T01 --> T02
  T01 --> T03
  T02 --> T04
  T03 --> T04
```

## Open questions

Which decisions could change the sequence or scope of the work?
