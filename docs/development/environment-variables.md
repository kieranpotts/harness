# Environment variables

This page lists every environment variable that configures the extensions in
this repository. All are optional.

| Variable                       | Extension      | Default                   | Purpose                                                          |
| ------------------------------ | -------------- | ------------------------- | ---------------------------------------------------------------- |
| `KP_PI_COMMAND_GATE_ALLOWLIST` | `command-gate` | _(empty)_                 | Additional program names that can run without approval.          |
| `KP_PI_COMMAND_GATE_FENCE`     | `command-gate` | _(empty)_                 | Directories that commands can't refer to.                        |
| `KP_PI_COMMAND_GATE_CWD`       | `command-gate` | Session working directory | Directory for running commands and resolving relative arguments. |
| `OLLAMA_HOST`                  | `web-search`   | `http://localhost:11434`  | Base URL of the Ollama server for web tools.                      |

The `pickling-penguins`, `role-switcher`, and `tool-gate` extensions have no
environment variables of their own.

## Setting variables

Extensions see the environment that Pi was started with. Export the variables
before starting Pi, and restart Pi after changing them. `/reload` isn't enough,
because it doesn't change the environment of the running process.

```sh
export KP_PI_COMMAND_GATE_ALLOWLIST="git,make"
export KP_PI_COMMAND_GATE_FENCE="${HOME}/.ssh,${HOME}/.aws"
pi
```

## `command-gate`

The variables are read in
[`index.ts`](../../src/extensions/command-gate/index.ts), and the lists are
parsed by `buildPolicy` in
[`policy.ts`](../../src/extensions/command-gate/policy.ts). See the
[extension's README](../../src/extensions/command-gate/README.md) for how the
checks work.

### `KP_PI_COMMAND_GATE_ALLOWLIST`

A comma-separated list of program names, eg. `git,make`. Spaces around names and
empty entries are ignored.

- The names are added to the fixed list of inspection programs, such as `ls` and
  `cat`. You can't use this variable to remove programs from the fixed list.

- Each name must exactly match the program as written in the command. Allowing
  `git` doesn't allow `/usr/bin/git`.

- Allowed programs still need approval if an argument names a sensitive file,
  and are still blocked from fenced directories.

### `KP_PI_COMMAND_GATE_FENCE`

A comma-separated list of directories, eg. `/home/me/.ssh,/home/me/.aws`. Spaces
around paths and empty entries are ignored. Commands that refer to one of these
directories, or to anything inside it, are denied without asking for approval.

- Use absolute paths. The extension doesn't expand `~`, so use `${HOME}` and let
  your shell expand it.

- Set the whole value to `none` to disable fencing explicitly. A blank value
  keeps the default. These currently have the same effect, because no
  directories are fenced by default.

### `KP_PI_COMMAND_GATE_CWD`

A single directory path. Use an absolute path, without `~`. An unset or blank
value uses the session's working directory.

The same directory is used to check relative arguments against the fence and to
run the command, so that both refer to the same files.

## `web-search`

`OLLAMA_HOST` is read in
[`index.ts`](../../src/extensions/web-search/index.ts). See the
[extension's README](../../src/extensions/web-search/README.md) for what the
extension does.

### `OLLAMA_HOST`

The base URL of the Ollama server, eg. `http://ollama.example:11434`. An unset
or blank value uses the default, `http://localhost:11434`. This is Ollama's
own environment variable, not a custom one for this project.

- Use the URL form with a scheme, as above. The extension doesn't expand `~`
  or accept Ollama's other host formats such as `:11434`.

## Adding a variable

Name the variable `KP_PI_<EXTENSION>_<SETTING>`, as in
`KP_PI_COMMAND_GATE_FENCE`. The `KP_PI_` prefix avoids conflicts with other
programs, and with Pi's own variables, which start with `PI_`. The extension's
name avoids conflicts between the extensions in this repository.

Exceptions are allowed to reuse the standard variables of programs. For example,
Ollama's own `OLLAMA_HOST` is the standard environment variable to define the
address of the Ollama server.

Document the variable on this page and in the extension's `README.md`.
