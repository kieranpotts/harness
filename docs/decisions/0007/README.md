# Apply a role's settings once, on selection

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

SUPERSEDED

Superseded by [0011](../0011/README.md).

## Context

A role changes the context that Pi supplies through the system prompt
(see [ADR 0006](../0006/README.md)). A particular model or thinking level
may suit that role, but the user has to select each separately. Only some
of the available tools may be relevant to the role.

## Decision

A role's Markdown file may include YAML front-matter that specifies a
preferred model, a thinking level, and a list of relevant tools.

When the user selects a role, the role switcher will try to apply the
preferred model and thinking level. The system prompt will list only the
tools relevant to the role.

The settings in the front-matter will be advisory.

## Consequences

A role's model and thinking level apply to the current session only. The
defaults for new sessions stay the same. In an earlier version of Pi, Pi saved
the model and thinking choices as defaults for future sessions.

The user can override the role's model and thinking level at any time.
Clearing the role will leave the current model and thinking level in place.

If a role references an invalid model or thinking level, a warning will be
shown, but the system prompt will still be changed to match the role's.

There will be no way to block a model from invoking tools that are not
associated with the selected role.
