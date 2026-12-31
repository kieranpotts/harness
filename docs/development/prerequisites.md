# Prerequisites

The tooling needed to develop the project, over and above the runtime
requirements listed in the project's root-level [`README`](../../README.md).

## Node.js

Development needs [Node.js](https://nodejs.org) 22.18 or newer, with `npm`. The
tests depend on Node's native type stripping, which is why there is a minimum
version. CI uses Node 24.

Install the development dependencies once, from the repository root:

```sh
npm install
```

> [!NOTE]
> `make install` does something different. It installs the extensions into your
> local copy of Pi.

## Pre-commit hooks

It is RECOMMENDED to install the [pre-commit](https://pre-commit.com) framework
to enable local validation hooks before committing. You need only to run the
following command once to install pre-commit system-wide:

```sh
pipx install pre-commit
```

Then install the hooks in your local copy of this repository:

```sh
pre-commit install
```

This installs all hook types declared in `.pre-commit-config.yaml`
(`pre-commit`, `commit-msg`).

The `validate-commit-message` hook checks the format of every commit message
against the conventions documented in [committing](./committing.md). The same
checks run in CI, via the `validate-commit-messages` workflow, so the hook is a
fast local preview of a gate that is enforced on push.

The `rumdl-fmt` hook formats the Markdown files in a commit, using the rules in
`.rumdl.toml`. If it changes a file, the commit stops. Stage the changes and
commit again.

## ShellCheck

[ShellCheck](https://www.shellcheck.net) is needed only when you change the
scripts in `run/`. See [testing](./testing.md).
