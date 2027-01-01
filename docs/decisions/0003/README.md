# No versioned releases

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-05-30
- **PR** — N/A

## Status

SUPERSEDED

Superseded by [0009](../0009/README.md).

## Context

The repository is public so that others can fork it. But the extensions are
expressly for personal use, and they are volatile. Any of them may change,
break, or be removed at any time.

## Decision

The Pi extensions will not be versioned. There will be no release tags, version
numbers, or changelog. The latest commit on the default branch is the only
supported version.

The `README` warns users that the extensions come with no support or
stability guarantees.

## Consequences

There is no release pipeline. A change is available as soon as it is pushed
to the default branch.

Users can't tell which version of an extension they have installed. To get a
fix, they have to pull the latest changes and run `make install` again.

The commit log is the only record of what changed.

## Alternatives

**Implement a formal release pipeline and changelog.** This option will be
revisited if demand for the extensions grows beyond the maintainer's own needs.
