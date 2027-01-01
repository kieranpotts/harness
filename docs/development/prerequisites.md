# Prerequisites

In addition to the [runtime requirements](../../README.md), install the
following tools for development.

## Make and Bash

Install GNU Make and Bash to run the [development targets](./tools.md).

## Node.js

Use [Node.js](https://nodejs.org) 22.19 or later with `npm`. Pi requires it, and
the tests rely on Node's native TypeScript support. CI uses Node.js 24.

Install the development dependencies from the repository root.

```sh
npm install
```

> [!NOTE]
> `make install` does something different. It installs the extensions
> into your local copy of Pi.

## Pre-commit hooks

Installing [pre-commit](https://pre-commit.com) is RECOMMENDED for local
validation. Install the framework once with `pipx`.

```sh
pipx install pre-commit
```

Then install the hooks in your local checkout.

```sh
pre-commit install
```

This installs all hook types declared in `.pre-commit-config.yaml`
(`pre-commit`, `commit-msg`).

The `validate-commit-message` hook checks the format of every commit message.
The `validate-commit-messages` workflow runs the same checks on every push.

The `rumdl-fmt` hook formats the Markdown files in a commit, using the rules in
`.rumdl.toml`. If it changes a file, the commit stops. Stage the changes and
commit again.

## ShellCheck

Install [ShellCheck](https://www.shellcheck.net). `make check` needs it to lint
the `run/` scripts.

## editorconfig-checker

[editorconfig-checker](https://github.com/editorconfig-checker/editorconfig-checker)
is needed only for `make lint-editorconfig`. CI pins its version in the
`lint-editorconfig.yaml` workflow. See [testing](./testing.md).
