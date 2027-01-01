# Define roles as Markdown files that replace the system prompt

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

ACCEPTED

## Context

Pi's system prompt tells the model that it is an expert coding assistant. That
doesn't suit other kinds of work, such as writing requirement specifications
or doing static security analysis.

Pi sends its system prompt with every model request. It can be changed by an
extension listening to the `before_agent_start` event, and returning an
alternative system prompt for the turn.

But the original prompt also dynamically injects the list of available tools,
the project's `AGENTS.md`, the available skills, and the working directory. So
replacing the default prompt fully is a bit more involved than simply providing
alternative static text. All of this information, which changes dynamically,
is lost if the extension doesn't recompile them into its replacement system
prompt. We can't reuse Pi's own function for building its default prompt,
because that function is private to its module — it is not exported.

## Decision

A "role switcher" extension will allow users to switch Pi's default system
prompt before making model calls, using a new `/role` command exposed by the
extension.

When a user selects a role, it will be saved to the session. The last-selected
role will be automatically re-selected when an old session is resumed.

Alternative roles, such as security analyst and domain expert, each with their
own system prompt, will be defined in Markdown files.

The extension will automatically discover roles in the user's directory
(`~/.pi/roles/`) and the current project (`.pi/roles/`), with project roles
of the same name overwriting user-level ones.

The implementation will be simple. The role files will be re-read on every turn,
so an edit to a role's Markdown file will take effect immediately.

The extension will replicate much of Pi's internal logic for augmenting system
prompts with dynamic information such as available skills and the content of
in-scope `AGENTS.md` files.

"Seed" roles will be committed to this repository. The installer will install
these alongside the extension itself. But the installer will not overwrite any
roles already installed. Once installed, users are expected to customize roles
for their own needs.

## Consequences

Adding or changing a role needs no coding — just Markdown.

Agent skills, `AGENTS.md`, and tools will continue to work as expected, when
the role switcher extension is installed and a role selected in the current
session.

The extension may need to be kept manually synchronized with internal Pi changes
to the composition of its default system prompt. Pi's prompt builder has been
restructured between v0.82. and v1.12, for example.

## Alternatives

**Put the identity in an Ollama Modelfile.** This does not work, because Pi's
system prompt overrides the one in the Modelfile. Even if it did work, it would
only be good when all model requests are routed through a local Ollama server.

**Return the role's text alone.** This is much simpler, but model's would not
be informed about a project's skills and tool list.
