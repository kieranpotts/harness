# Environment variables

This page lists every environment variable that configures the extensions in
this repository. All are optional.

| Variable                 | Extension      | Default                   | Purpose                                                          |
| ------------------------ | -------------- | ------------------------- | ---------------------------------------------------------------- |
| `COMMAND_GATE_ALLOWLIST` | `command-gate` | _(empty)_                 | Additional program names that can run without approval.          |
| `COMMAND_GATE_FENCE`     | `command-gate` | _(empty)_                 | Directories that commands can't refer to.                        |
| `COMMAND_GATE_CWD`       | `command-gate` | Session working directory | Directory for running commands and resolving relative arguments. |

The `pickling-penguins`, `role-switcher`, and `tool-gate` extensions have no
environment variables of their own.

## Setting variables

Extensions see the environment that Pi was started with. Export the variables
before starting Pi, and restart Pi after changing them. `/reload` isn't enough,
because it doesn't change the environment of the running process.

```sh
export COMMAND_GATE_ALLOWLIST="git,make"
export COMMAND_GATE_FENCE="${HOME}/.ssh,${HOME}/.aws"
pi
```

## `command-gate`

The variables are read in
[`index.ts`](../../src/extensions/command-gate/index.ts), and the lists are
parsed by `buildPolicy` in
[`policy.ts`](../../src/extensions/command-gate/policy.ts). See the
[extension's README](../../src/extensions/command-gate/README.md) for how the
checks work.

### `COMMAND_GATE_ALLOWLIST`

A comma-separated list of program names, eg. `git,make`. Spaces around names and
empty entries are ignored.

- The names are added to the fixed list of inspection programs, such as `ls` and
  `cat`. You can't use this variable to remove programs from the fixed list.

- Each name must exactly match the program as written in the command. Allowing
  `git` doesn't allow `/usr/bin/git`.

- Allowed programs still need approval if an argument names a sensitive file,
  and are still blocked from fenced directories.

### `COMMAND_GATE_FENCE`

A comma-separated list of directories, eg. `/home/me/.ssh,/home/me/.aws`. Spaces
around paths and empty entries are ignored. Commands that refer to one of these
directories, or to anything inside it, are denied without asking for approval.

- Use absolute paths. The extension doesn't expand `~`, so use `${HOME}` and let
  your shell expand it.

- Set the whole value to `none` to disable fencing explicitly. A blank value
  keeps the default. These currently have the same effect, because no
  directories are fenced by default.

### `COMMAND_GATE_CWD`

A single directory path. Use an absolute path, without `~`. An unset or blank
value uses the session's working directory.

The same directory is used to check relative arguments against the fence and to
run the command, so that both refer to the same files.

## Adding a variable

Prefix the name with the extension's name, as in `COMMAND_GATE_FENCE`. Document
the variable on this page and in the extension's `README.md`.
