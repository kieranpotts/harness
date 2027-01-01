# Pi [![CI check pipeline status][ci-badge]][ci-workflow]

<!-- Agents MUST read `./AGENTS.md`. This document is primarily for humans. -->

**Personal and experimental extensions for the [Pi coding agent][pi].**

I use these extensions when I'm at the keyboard working with Pi. For unattended
workflows, see [Genie][genie], which runs Pi in a sandboxed container with a
model routing proxy and a gated MCP server.

> [!WARNING]
> I build these extensions for personal use. They may change, break, or
> disappear at any time. I don't offer support or guarantee stability.

## ☑️ Requirements

Install the [Pi coding agent][pi] locally and check that `pi` is on your `PATH`.

```sh
npm install -g @earendil-works/pi-coding-agent
```

## 🧭 Usage

Follow each extension's link for usage instructions and limitations.

- [`command-gate`](./src/extensions/command-gate/README.md) replaces `bash`
  with a runner that executes one program at a time. It rejects shell control
  operators and asks before running non-allow-listed programs, or commands that
  name sensitive files. (The allow-list includes `git` and `make` by default.)

- [`pickling-penguins`](./src/extensions/pickling-penguins/README.md) replaces
  Pi's "Working..." status with random messages such as "Pickling penguins...".

- [`role-switcher`](./src/extensions/role-switcher/README.md) adds a `/role`
  menu for switching system prompts. Choose from seven roles or write your own
  in Markdown. Roles can also set the model, thinking level, and active tools.

- [`tool-gate`](./src/extensions/tool-gate/README.md) prompts the user before
  making calls to dangerous built-in tools such as `write` and `edit`, or calls
  that name sensitive files in path arguments.

## Installing and updating

From the repository root, run `make install` to install all four extensions.
The installer requires Bash. To select individual extensions to install, or to
pass other options, use `ARGS`.

| Command                                      | Effect                                       |
| -------------------------------------------- | -------------------------------------------- |
| `make install`                               | Install all available extensions.            |
| `make install ARGS=role-switcher`            | Install one extension and its bundled roles. |
| `make install ARGS="command-gate tool-gate"` | Install both gates.                          |
| `make install ARGS=--list`                   | List available extensions (`-l`).            |
| `make install ARGS=--help`                   | Show installer help (`-h`).                  |

If Make is unavailable, call `./run/install` directly. Pass names or options
after the script name, eg. `./run/install command-gate tool-gate`.

The installer replaces each selected extension directory under
`~/.pi/agent/extensions/`. To update an extension, pull the latest changes
from this repository and then simply re-run the installer.

You can also copy an extension directory manually. There's no build step.

```sh
mkdir -p ~/.pi/agent/extensions
cp -R src/extensions/pickling-penguins ~/.pi/agent/extensions/
```

Pi loads new and updated extensions the next time it starts. To load them
in the current session, enter `/reload` into Pi's prompt.

## 📓 Developer documentation

See the [contributing guidelines](./CONTRIBUTING.md).

---

Copyright © 2020-present Kieran Potts, [MIT license](./LICENSE.txt)

Owain Lewis's [`pi-extensions`][owain-pi-extensions] inspired this project's
structure. His "funny status" extension was the direct inspiration for
[`pickling-penguins`](./src/extensions/pickling-penguins/README.md), my first Pi
extension. The [Pi example extensions][pi-example-extensions] are another useful
reference point.

[ci-badge]: https://github.com/kieranpotts/pi/actions/workflows/check.yaml/badge.svg
[ci-workflow]: https://github.com/kieranpotts/pi/actions/workflows/check.yaml
[genie]: https://github.com/kieranpotts/genie
[owain-pi-extensions]: https://github.com/owainlewis/pi-extensions/
[pi]: https://pi.dev/
[pi-example-extensions]: https://github.com/earendil-works/pi/blob/main/packages/coding-agent/examples/extensions/README.md
