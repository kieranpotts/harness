# Keep tool selection out of roles

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2027-01-01
- **Decision date** — 2027-01-01
- **PR** — N/A

## Status

ACCEPTED

Supersedes [0007](../0007/README.md).

## Context

[ADR 0007](../0007/README.md) let a role's front-matter name a preferred model,
a thinking level, and a list of relevant tools. It described all three as
advisory.

The tool list turned out not to be advisory. The "role switcher" extension
applied it by replacing Pi's active tool set, and Pi rejects calls to tools that
are not active. This caused several problems.

- Tool restrictions outlasted the role. A role without a tool list kept the
  previous role's tools. For example, switching from `software-architect` to
  `computer-programmer` left the programmer unable to edit files or run
  commands. Clearing the role did not restore the tools either.

- A role's list replaced the whole toolset. It turned off tools the role's
  author could not know about, such as those from MCP servers and other
  extensions.

- The extension had two responsibilities: changing what the model is asked to
  be, and changing what it is able to do.

Pi has its own ways to select tools: the `defaultTools` setting, and the
`--tools` and `--exclude-tools` options. Having this feature in the role
switcher extension creates confusion as to where tools should be best
configured.

## Decision

We will remove tool selection from roles. The role switcher will never change
the active tools, and will ignore a `tools` key in a role's front-matter, as it
does any other key it doesn't recognize.

A role's front-matter may still name a preferred model and thinking level. The
role switcher will try to apply them once, when the user selects the role. They
remain advisory.

- They apply to the current session only, and do not change the defaults for
  new sessions.

- The user can override them at any time. Clearing the role leaves them in
  place.

- If either is invalid, the extension will show a warning but still activate the
  role's prompt.

The bundled roles that had read-only tools will instead be told in their prompts
what they may change. The code reviewer must not modify files, for example.

## Consequences

Switching roles no longer affects what the model is able to do. Any role can
follow any other in the same session, and tools from MCP servers and other
extensions stay available.

Roles can no longer enforce read-only access. A prompt is an instruction, not a
control, and a model may ignore it. Users who need enforcement must restrict
Pi's tools. The `tool-gate` and `command-gate` extensions already do this.

Existing roles continue to work, but roles that were read-only now gain access
to all active tools.

Pi's `grep`, `find`, and `ls` tools are off by default. Some roles used to turn
them on. Users who want them must now add them to `defaultTools`.

The system prompt describes every active tool, whatever the role.

## Alternatives

**Restore the previous tools when a role has no tool list, or is cleared.** This
would fix the restrictions that outlast a role, but the extension would have to
track a baseline tool set, and reconcile it with changes made by the user, and
by MCP servers and other extensions, while the role was active.

**List relevant tools in the system prompt only.** This is what ADR 0007
described. The model would still receive the definitions of the unlisted tools,
so the prompt would contradict them.

**Remove the model and thinking level, too.** This would leave the extension
with the system prompt alone. But these settings don't limit what the next role
can do, and it is useful to set them along with the role.
