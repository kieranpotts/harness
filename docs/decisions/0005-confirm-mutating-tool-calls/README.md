# Confirm mutating and sensitive tool calls

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

ACCEPTED

## Context

Out of the box, Pi has no permission prompts. It runs every tool call that a
model makes. Thus, in a raw installation, a model can overwrite any file, or
read any secret, without prior approval from the user.

Pi provides the necessary hooks to add permission prompts. It sends a
`tool_call` event before each tool runs. Handlers can listen to that event,
inspect it, and optionally block the call.

The event covers every tool, including those that come from MCP servers.

## Decision

A "tool gate" extension will prompt the user to approve two kinds of tool call.

- **Mutating calls** that write, edit, move, and create files and directories.
  These types of calls are recognized from tools' names, so MCP tools such as
  `mcp_write_file` will be automatically included in this group.

- **Calls that name a sensitive file**, whether to read or write it. Files such
  as `.env`, `id_rsa`, and `*.pem` will be recognized by their filename.

All other calls will run without an approval prompt.

The default response to a prompt will be to deny. If the user does not respond
to a tool prompt within 60 seconds, or if the session has no interactive UI, the
tool call will be denied.

Logging is not in scope at this time.

## Consequences

Routine reads and other safe operations are allowed by default, and do not
interrupt the user.

With this extension installed, Pi will not be able to edit files when it is run
in its print and RPC modes. In those modes, there is no interactive UI through
which to prompt the user.

Both checks depend on naming conventions for tool calls. A mutating tool will
not be gated by this extension if its name is not on the block list. For
example, a tool named `delete_file` will run without a prompt. Likewise, a
secret will not be noticed if it is a file with an ordinary name, such as
`config.json`.

This extension also cannot see inside a `bash` command. A separate decision
will address this.
