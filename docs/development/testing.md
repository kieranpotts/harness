# Testing

Before committing, run the following checks.

```sh
make check
```

`make check` runs ESLint, ShellCheck, type-checking, tests, and the Pi version
drift check, in that order. It stops at the first failure.

The [check workflow](../../.github/workflows/check.yaml) runs the same script
on every push and pull request.

To run an individual check, use the corresponding `make` target. Pass tool
options with `ARGS`, eg. `make typecheck ARGS=--watch`.

| Command                  | Tool                 |
| ------------------------ | -------------------- |
| `make lint`              | ESLint               |
| `make fix`               | ESLint with `--fix`  |
| `make lint-shell`        | ShellCheck           |
| `make typecheck`         | `tsc --noEmit`       |
| `make test`              | Node's test runner   |
| `make drift`             | `pi --version`       |
| `make lint-editorconfig` | editorconfig-checker |

`make check` doesn't run `make lint-editorconfig`.

## Linting

[ESLint](https://eslint.org) uses the
[neostandard](https://github.com/neostandard/neostandard) config in
`eslint.config.js`.

Use `make fix` rather than formatting code by hand.

## Type-checking

`tsc` checks the types in `src/` and `test/` against the version of Pi pinned in
`package.json`.

## Tests

Tests use the [Node.js test runner](https://nodejs.org/api/test.html)
(`node:test` and `node:assert`), which runs the TypeScript files directly.
There is no test framework, and no build step. See
[ADR 0002](../decisions/0002/README.md).

Test files are in `test/`, mirroring the layout of `src/`, and are named
`*.test.ts`. They MUST NOT go in `src/`, because otherwise the installer
would ship the tests alongside the extension files.

```sh
make test                 # Run all tests once.
make test ARGS=--watch    # Rerun on change.
```

## Pi version drift

The type-checker and the tests use the version of Pi pinned in `package.json`,
but the extensions run in the version you have installed. `make drift` fails if
the two differ.

To test against the installed version, use the output of `pi --version` as the
package version. Then rerun `make check`.

```sh
npm install --save-dev --save-exact @earendil-works/pi-coding-agent@"$(pi --version)"
```

The `role-switcher` extension depends on the names of two sections in Pi's
system prompt. Its tests use Pi's own prompt builder and a real Pi session, and
fail if an upgrade breaks it. See [ADR 0010](../decisions/0010/README.md). It
also depends on the order of Pi's events when a skill is loaded, which
`skill-session.test.ts` checks with a scripted model. See
[ADR 0012](../decisions/0012/README.md).

The script skips the drift check when Pi isn't installed, such as in CI.

## Shell scripts

`make lint-shell` runs [ShellCheck](https://www.shellcheck.net) on the scripts
in `run/`. The exclusions are in `.shellcheckrc`. `make check` includes it.

## EditorConfig

`make lint-editorconfig` checks every tracked file against `.editorconfig`,
using
[editorconfig-checker](https://github.com/editorconfig-checker/editorconfig-checker).
The `Lint EditorConfig` workflow runs the same check in CI.

Indent sizes aren't checked, because the checker rejects the hanging indents
used in block comments.
