# Requirements specification

## Context

This project is a collection of extensions for people working interactively with
the [Pi coding agent](https://pi.dev). Users choose which extensions to
install. The behaviors below apply when Pi has loaded the named extension.

## Behaviors

### B1 — Select extensions to install

`make install` installs all extensions under `~/.pi/agent/extensions/`.
With one or more extension names in `ARGS`, the installer replaces only the
named extension directories. For example, `make install ARGS=tool-gate`
leaves an existing installation of `command-gate` untouched.

### B2 — Switch roles during a conversation

With [role-switcher](../../src/extensions/role-switcher/README.md), the user
can enter `/role` to choose a system prompt for the current conversation.
Choosing the default prompt clears the role. A role can also set the model
and thinking level.

### B3 — Review tool calls

[tool-gate](../../src/extensions/tool-gate/README.md) asks for approval before
Pi runs a tool whose name matches a mutating operation or whose checked path
arguments name a sensitive file. For example, both a write to `README.md`
and a read of `.env.local` require approval.

### B4 — Run a single program

[command-gate](../../src/extensions/command-gate/README.md) replaces Pi's
`bash` tool. It passes arguments directly to one program and rejects commands
containing shell control operators such as `|` or `&&`. It asks for approval
before running a program outside the allow list or a command that names a
sensitive file.

### B5 — Search the web and fetch pages

[web-search](../../src/extensions/web-search/README.md) gives models the
`web_search` and `web_fetch` tools. Both use the local Ollama server's web
API, including when another provider supplies the model.

### B6 — Vary the working message

When the agent starts working,
[pickling-penguins](../../src/extensions/pickling-penguins/README.md)
replaces Pi's "Working..." message with a randomly chosen verb and noun,
such as "Pickling penguins...".

## Qualities

### Q1 — Preserve user roles

When installing or updating `role-switcher`, the installer copies the bundled
roles only if `~/.pi/roles/` contains no roles. Existing roles remain unchanged.

### Q2 — Require explicit approval for flagged tool calls

If the user dismisses the prompt, leaves it unanswered for 60 seconds, or
runs Pi without an interactive UI, `tool-gate` blocks the flagged call.
