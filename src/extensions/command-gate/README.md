# `command-gate`

Replaces Pi's `bash` tool with a runner that executes exactly one program,
passing arguments directly to the program without asking a shell to interpret
them.

## Installing

From the repository root, run the following command.

```sh
make install ARGS=command-gate

# Or
./run/install command-gate
```

Use `/reload` in an existing Pi session.

## How it works

The [`tool-gate`](../tool-gate/README.md) extension checks tool names and path
arguments, but it can't tell what a `bash` command does by looking at the tool
name alone. The `command-gate` extension handles this use case.

Pi uses the replacement `bash` tool provided by this extension. It does the
following, in this order.

### Deny invalid commands and fenced paths

After trimming surrounding whitespace, the extension rejects an empty command,
unbalanced quotes, or any of the following characters. These characters are not
even allowed inside quotes.

- `|`, `&`, `;`, `<`, and `>`.
- A backtick or a newline.

Characters such as `$`, `*`, `?`, parentheses, braces, and backslashes pass
through literally, as there's no shell to interpret them.

If you configure a path fence — see **configuration**. The extension checks the
program name and each argument as a path. It rejects the command if any of
them resolves to a fenced directory or a path inside it.

### Ask for confirmation

The extension asks for approval if either of the following conditions applies.

- The program name isn't on the allow-list.
  By default, this includes `git`, `make`, `node`, `python`, `npm`, `pip`,
  `go`, and `cargo`.

- A token matches a sensitive filename such as `.env`, `id_rsa`, `*.pem`,
  `*.key`, `.netrc`, or `credentials`. Even an allowed program such as `cat`
  requires approval for `cat .env`.

Commands are denied by default. Dismissing the dialog, waiting 60 seconds, or
running without an interactive UI blocks the command.

### Run allowed commands

If the command passes the preceding checks, the command is allowed to run.

The following programs are on a fixed allow-list. They always run without
prompting.

```plaintext
ls  cat  head  tail  grep  find  wc  file  pwd  echo
which  stat  diff  tree  sort  uniq  cut  basename  dirname
```

Set `KP_PI_COMMAND_GATE_ALLOWLIST` to extend the list of allowed commands. For
example, to run `git` and `make` without prompting, run the following command
before starting Pi.

```sh
export KP_PI_COMMAND_GATE_ALLOWLIST="git,make"
```

## Configuration

Set these optional environment variables before starting Pi. Separate entries
with commas.

| Variable                       | Default                   | Meaning                                                          |
| ------------------------------ | ------------------------- | ---------------------------------------------------------------- |
| `KP_PI_COMMAND_GATE_ALLOWLIST` | _(empty)_                 | Additional program names that can run without approval.          |
| `KP_PI_COMMAND_GATE_FENCE`     | _(empty)_                 | Absolute directory paths to block.                               |
| `KP_PI_COMMAND_GATE_CWD`       | Session working directory | Directory for running commands and resolving relative arguments. |

If the allow-list is unset or empty, only the fixed list of programs can run
without approval. An empty fence keeps the default so a blank variable can't
accidentally remove restrictions. Use `KP_PI_COMMAND_GATE_FENCE=none` to disable
fencing explicitly.

For example, to fence off three directories in your home directory, run the
following command before starting Pi.

```sh
export KP_PI_COMMAND_GATE_FENCE="${HOME}/.ssh,${HOME}/.aws,${HOME}/.gnupg"
```

## Limits

- **The allow-list only checks command names.** It doesn't guarantee read-only
  access. A seemingly harmless program name on the allow-list may still write
  files or run other programs.

- **The extension can't detect secrets inside files.** It checks only the
  last part of each path, ignoring case. For example, in `.ssh/config`,
  it checks only `config`. That name doesn't match any of the sensitive
  filename patterns that the extension checks.

- **Search patterns can trigger a prompt.** The extension treats the program
  name and every argument as a possible path. In `find . -name '*.pem'`, the
  pattern itself ends in `.pem`, so the extension asks for approval even if
  no files match.

- **The fence checks literal paths.** It doesn't follow symbolic links or
  inspect paths a program constructs at runtime. The checks run inside Pi
  and provide no process isolation.

- **The extension keeps no audit log.**

## Files

| File                 | Purpose                                                                    |
| -------------------- | -------------------------------------------------------------------------- |
| `index.ts`           | Reads the environment and resolves the working directory for each call.    |
| `policy.ts`          | Splits commands into tokens and decides whether to deny, prompt, or allow. |
| `sensitive-files.ts` | Matches the same filename patterns as `tool-gate`.                         |
| `register-bash.ts`   | Registers the tool, asks for approval, and runs the program.               |
| `tool-result.ts`     | Formats results for Pi's built-in `bash` renderer.                         |

Tests in `test/extensions/command-gate/` check the policy and compare the
filename patterns with the same ones that are duplicated in the separate
`tool-gate` extension.
