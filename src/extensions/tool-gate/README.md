# `tool-gate`

Asks you to approve tool calls that match a mutating tool name or refer to a
sensitive filename. Use it when you're at the keyboard to review each request.

## Installing

From the repository root, run the following command.

```sh
make install ARGS=tool-gate

# Or
./run/install tool-gate
```

Use `/reload` in an existing Pi session. There are no settings or environment
variables to configure.

## What it does

Before Pi runs a tool, the extension checks the `tool_call` event against two
rules. If either match, a confirmation dialog is shown before the tool call
is made.

- **Sensitive filenames.** The extension checks the basename of each path,
  ignoring case. It recognizes `.env` and variants such as `.env.local`,
  SSH key names such as `id_rsa` and `id_ed25519.pub`, `*.pem`, `*.key`,
  `*.p12`, `*.pfx`, `.netrc`, `.npmrc`, `.pgpass`, `credentials`, and
  `.git-credentials`. This rule applies even to reads.

- **Mutating tool names.** The extension checks whether the name ends in
  `write`, `edit`, `write_file`, `edit_file`, `move_file`, or
  `create_directory`, ignoring case. This covers Pi's `write` and `edit`
  tools, plus names such as `mcp_move_file`. But it doesn't catch every
  possible mutating tool call.

Only explicit approval lets a flagged call proceed. Dismissing the dialog,
waiting 60 seconds, or running without an interactive UI, blocks the call.

## Limits

- **Tool names are a convention.** A tool with an unfamiliar name can change
  files without matching the rule.

- **Only specific arguments are checked.** The extension reads strings and
  arrays of strings under `path`, `paths`, `source`, `destination`, `file`,
  `files`, `filepath`, and `target`.

- **File contents and directories are ignored.** A secret in `config.json`
  or `.ssh/config` won't match the filename rule, though such files may
  contain secrets.

- **Commands need a separate extension.** This extension can't inspect the
  `command` string passed to `bash`. The `command-gate` extension handles
  this use case.

- **The extension keeps no audit log.**
