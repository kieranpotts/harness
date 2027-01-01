# Replace `bash` with a shell-free command runner

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

ACCEPTED

## Context

The "tool gate" extension — see [ADR 0005](../0005/README.md) —
requires user confirmation of potentially dangerous operations, such as file
writes or access to secrets. But this extension can't interpret a `bash`
command, so the shell has ways to work around the tool gates. For example,
a model could choose to write a file using `cat > file` instead. This would
not trigger a user prompt to confirm the operation.

<!-- An earlier extension, `audited-tools`, had replaced `bash` for the unattended
harness. It ran a program only if it was on an allowlist, and denied everything
else. The list included language runtimes such as `node` and `python`, which can
do anything, so every command had to be confirmed as well. -->

## Decision

A "command gate" extension will register its own tool named `bash`, which will
take precedence over Pi's built-in tool of the same name.

Unlike Pi's built-in `bash` tool, the replacement `bash` tool will not use
a shell. Instead, the provided command will be split into a program and its
arguments, which will be run instead with Node's `execFile`.

Before execution, each command will be either denied, allowed, or confirmed.

A command will be automatically **denied** when it has a shell operator, such as
`|`, `;`, or `>`, or unbalanced quotes — which would not work without a shell. A
command will also be denied if it reaches into a directory that the user has
fenced off. The user can't approve denied commands — these just fail without
prompting the user.

A command will be automatically **allowed** when the program is on a hard-coded
allow-list. This list will consist of read-only commands such as `ls` and
`grep`. Alternatively, a custom allow-list can be configured by the user, so
the user will have the option of allowing `git` and `make`, for example.

For all other commands, the user is prompted to **confirm** before it is
executed. Commands than name sensitive files will also trigger a prompt.
The list of sensitive file names will be replicated from the "tool gate"
extension.

## Consequences

Command injection is prevented by the design.

The agent won't be able to use pipes, redirection, or command chaining, and it
will have to run one program at a time. Characters such as `$` and `*` in
commands will reach the program as plain text, because there will be no shell
to expand them.Other features of the built-in `bash` tool, such as streaming
output, will be lost, too.

The gate is not perfect. The allow-list checks the program, but not its
arguments. The commands `find . -delete` and `find . -exec rm {} +` are not
read-only, but the `find` will be on the allow-list as a predominantly
read-only command. Likewise, `sort -o` will write to a file, without the
user being prompted for their confirmation beforehand.

`git` and `make` can also run arbitrary code. So too can runtime environments
like `python` and `node`. It is expected that many such programs will be allowed
by users.

## Alternatives

**Confirm every `bash` call.** This would be a much simpler implementation,
but most commands are harmless, and yet the user will be prompted to confirm
every one of them. In reality, users learn to blindly click "approve" for all
such prompts — making such a gate ineffective.
