# Let Pi build the system prompt for a role

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2027-01-01
- **Decision date** — 2027-01-01
- **PR** — N/A

## Status

ACCEPTED

Supersedes [0006](../0006/README.md).

## Context

[ADR 0006](../0006/README.md) defined roles as Markdown files, and had the "role
switcher" extension rebuild Pi's whole system prompt around the role. At the
time, the only way for an extension to change the prompt was to replicate a lot
of Pi's internal logic to build a full replacement system prompt. Pi did not
export its prompt builder logic.

Pi now builds its prompt from structured options, which extensions can edit in
the `before_agent_start` event. Pi's documentation recommends editing them
instead of replacing the prompt.

For this reason, we can revisit the design of the "role switcher" extension.

## Decision

We will let Pi build the custom system prompt. When a role is active, the
extension will set the role's text as Pi's custom prompt, in the options for
that turn.

When using a custom prompt, Pi still leaves out the lists of available tools and
skills. Thus, this information does not pass to the model via the system prompt
(but may be communicated via other context). The role extension will now extract
the output for these two sections from Pi's default prompt, and add them back
to the custom prompt. The extension no longer replicates the generation of these
sections of the prompt.

Pi's built-in references to its own documentation will continue to be excluded
from the custom prompt.

A role will override a custom prompt supplied via a `SYSTEM.md` file. It will
also override any custom prompt configured by another extension that happens to
run earlier.

## Consequences

There is much less code to keep synchronized with Pi. Changes to Pi's wording
and layout, and sections from other extensions, reach roles automatically.

The extension still depends on the names of two sections, `tools` and `rules`,
in Pi's default prompt. Since Pi's default prompt is just freeform text, this
makes the extension somewhat brittle. But the tests use Pi's own prompt
builder and a real Pi session, so the tests are expected to fail if a Pi upgrade
changes either of these sections of the default prompt.

Switching roles partway through a session no longer always replaces the original
prompt. Some models accept system messages in the middle of a conversation. For
those, Pi leaves the original prompt in place and sends the new role as an
update, which keeps the model's prompt cache. The model sees both identities,
and is told that the later one applies. Other models get a single, updated
prompt. All models behave consistently if the user selects a role at the start
of a new session, before the first message is sent to the model.

## Alternatives

**Set only the custom prompt.** This is the simplest option, and needs no
knowledge of Pi's section names. But roles would lose the rules that tell models
how to use each tool.
