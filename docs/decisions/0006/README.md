# Define roles as Markdown files that replace the system prompt

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

SUPERSEDED

Superseded by [0010](../0010/README.md).

## Context

Pi's system prompt tells the model that it is an expert coding assistant. That
doesn't suit other kinds of work, such as writing requirements specifications
or doing static security analysis.

Pi sends its system prompt with every model request. It can be changed by an
extension listening to the `before_agent_start` event and returning an
alternative system prompt for the turn.

Pi also includes the available tools, the project's `AGENTS.md`, the
available skills, and the working directory in its prompt. A static
replacement would lose that context. The extension must rebuild it because
Pi doesn't export its prompt builder.

## Decision

A "role switcher" extension will allow users to switch Pi's default system
prompt before making model calls, using a new `/role` command exposed by the
extension.

When a user selects a role, it will be saved to the session. Resuming a session
will restore the last selected role.

Alternative roles, such as security analyst and domain expert, each with their
own system prompt, will be defined in Markdown files.

The extension will automatically discover roles in the user's directory
(`~/.pi/roles/`) and the current project (`.pi/roles/`), with project roles
taking precedence over user roles of the same name.

The implementation will be simple. The role files will be reread on every turn,
so an edit to a role's Markdown file will take effect immediately.

The extension will replicate much of Pi's internal logic for augmenting system
prompts with dynamic information such as available skills and the content of
in-scope `AGENTS.md` files.

The repository will include a set of "seed" roles. `make install` will
copy them alongside the extension and preserve any existing roles so users
can customize them.

## Consequences

Adding or changing a role needs no coding — just Markdown.

Skills, `AGENTS.md` instructions, and tools will continue to work as expected
when a role is active.

The extension may need to be kept manually synchronized with internal Pi changes
to the composition of its default system prompt. Pi's prompt builder was
restructured between v0.82 and v1.12, for example.

## Alternatives

**Put the identity in an Ollama Modelfile.** This does not work, because Pi's
system prompt overrides the one in the Modelfile. Even if it did work, it would
only be good when all model requests are routed through a local Ollama server.

**Return the role's text alone.** This is much simpler, but models would not
be informed about a project's skills and tool list.
