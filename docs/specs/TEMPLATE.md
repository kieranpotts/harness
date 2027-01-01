# Proposal title, eg. "Confirm reads of sensitive files"

- **Authors** — Your Name [@your-github-handle], ...
- **Created** — YYYY-MM-DD
- **Last updated** — YYYY-MM-DD
- **Proposal PR** — #...
- **Type** — BEHAVIOR | QUALITY | EPIC
- **Origin** — Link to the accepted PRD in `docs/ideas/<slug>/README.md`.
  Remove this field if there is no PRD.

## Status

DRAFT | PROPOSED | ACCEPTED | RELEASED | REJECTED | SUPERSEDED

<!-- Link to any proposal this one supersedes. If this proposal is later
superseded, link to its replacement here. -->

## Summary

What will change for someone installing the harness or working in Pi? Name the
affected extensions, tools, or commands.

## Motivation

Describe a Pi session or installation where the current behavior falls short.
Who encounters the problem, and what happens today?

## Proposed behavior

Identify the behaviors or qualities to add or change in
`docs/specs/SPECIFICATION.md`. For each, give the starting conditions, the
action, and an observable result.

For example, if a model asks to read `.env.local` and the user dismisses the
approval dialog, what does the model receive? What happens without a UI?

## Out of scope

Which related cases will remain unchanged? For a filename rule, for example,
say whether it also applies to paths embedded in a command.

## Impact

Describe any effects on existing Pi sessions, user settings, other
extensions, and updates. Link to any relevant ADRs in `docs/decisions/`.

## Alternatives

What other approaches did you consider? Explain why you chose this behavior
over those options, including keeping the current behavior.

## Open questions

What remains undecided, and which questions can wait until implementation?
