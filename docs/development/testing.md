# Testing

Before committing, run the following checks.

```sh
make check
```

`make check` runs ESLint, type-checking, tests, and the Pi version drift check,
in that order. It stops at the first failure.

The [check workflow](../../.github/workflows/check.yaml) runs the same script
on every push and pull request.

To run an individual check, use the corresponding `make` target. Pass tool
options with `ARGS`, eg. `make typecheck ARGS=--watch`.

| Command          | Tool                |
| ---------------- | ------------------- |
| `make lint`      | ESLint              |
| `make fix`       | ESLint with `--fix` |
| `make typecheck` | `tsc --noEmit`      |
| `make test`      | Node's test runner  |
| `make drift`     | `pi --version`      |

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

The `role-switcher` extension mirrors some of Pi's internals, so it also needs
to be kept synchronized with the latest Pi release. Its tests compare its prompt
with the output of Pi's own prompt builder, and fail if the two differ. See
[ADR 0006](../decisions/0006/README.md).

The script skips the drift check when Pi isn't installed, such as in CI.

## Shell scripts

`make check` doesn't cover the shell scripts. After changing a shell script, run
[ShellCheck](https://www.shellcheck.net) from the repository root.

```sh
shellcheck run/check run/drift run/fix run/format run/install run/lint \
  run/test run/typecheck run/version run/inc/fn/*.sh run/inc/var/*.sh
```

## EditorConfig

The `Lint EditorConfig` workflow checks every file against `.editorconfig`. To
run the same check locally, install the
[editorconfig-checker](https://github.com/editorconfig-checker/editorconfig-checker)
and run `ec`.

Indent sizes aren't checked, because the checker rejects the hanging indents
used in block comments.
