# Apply a role's settings once, on selection

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

ACCEPTED

## Context

A role — see [ADR 0006](../0006-roles-as-prompt-files/README.md) — changes what
information is injected into a model's context via the system prompt. This
information may suit a particular model or thinking level, which the user has
to select separately to the role. Furthermore, certain tools may be more
applicable to a role than other tools — so the model need not be told about
the existence of all the available tools.

## Decision

A role's Markdown file may include YAML front-matter in which the role may be
optionally mapped to a preferred model, thinking level, and a list of relevant
tools.

When a role is selected by the user, the role switcher extension will attempt
to change to the preferred model and thinking level. Furthermore, the system
prompt will inform the model only of the tools relevant to the role.

A role's YAML front-matter will be advisory only.

## Consequences

Selecting a role that changes the model also changes the default model for
all future sessions.

If the user subsequently changes the model or thinking level, this change will
override the existing selection in the normal way. Thus, a user can override a
role's model and thinking level — which is advisory only.

When the user deselects a role, the previously-selected model or thinking level
will not revert to what they were before the role was selected.

If a role references an invalid model or thinking level, a warning will be
shown, but the system prompt will still be changed to match the role's.

There will be no way to block a model from invoking tools that are not
associated with the selected role.
