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
command, so a model can bypass the gate. For example,
a model could choose to write a file using `cat > file` instead. This would
not trigger a user prompt to confirm the operation.

## Decision

A "command gate" extension will register its own tool named `bash`, which will
take precedence over Pi's built-in tool of the same name.

The replacement will split each command into a program and its arguments,
then run the program with Node's `execFile` without invoking a shell.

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

The user will be prompted to **confirm** all other commands before they run.
Commands that name sensitive files will also trigger a prompt. The extension
will use the same list of sensitive filenames as the "tool gate" extension.

## Consequences

Running the program directly prevents the shell from interpreting its arguments
as additional commands.

The agent won't be able to use pipes, redirection, or command chaining, and it
will have to run one program at a time. Characters such as `$` and `*` in
commands will reach the program as plain text, because there will be no shell
to expand them. Other features of the built-in `bash` tool, such as streaming
output, will be lost, too.

The gate is not perfect. The allow-list checks the program, but not its
arguments. The commands `find . -delete` and `find . -exec rm {} +` are not
read-only, but `find` will be on the allow-list as a predominantly read-only
command. Likewise, `sort -o` can write to a file without prompting the user for
confirmation.

`git` and `make` can also run arbitrary code. So too can runtime environments
like `python` and `node`. It is expected that many such programs will be allowed
by users.

## Alternatives

**Confirm every `bash` call.** This would be a much simpler implementation,
but it would prompt users even for routine commands. Users may learn to
approve every prompt without reading it, making the gate ineffective.
