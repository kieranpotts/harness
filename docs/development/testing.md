# Testing

Run all the checks before committing:

```sh
make check
```

This runs the linter, then the type-checker, then the tests, then the Pi version
drift check, and stops at the first failure. The
[`Check`](../../.github/workflows/check.yaml) workflow runs the same script on
every push and pull request.

Each check can be run on its own. To pass extra arguments to the underlying
tool, run the script directly. The checks are also available as `npm run`
scripts.

| Command          | Script            | Tool                    |
| ---------------- | ----------------- | ----------------------- |
| `make lint`      | `./run/lint`      | ESLint                  |
| `make fix`       | `./run/fix`       | ESLint, with `--fix`    |
| `make typecheck` | `./run/typecheck` | `tsc --noEmit`          |
| `make test`      | `./run/test`      | Node's test runner      |
| `make drift`     | `./run/drift`     | `pi --version`          |
| `make check`     | `./run/check`     | All but `make fix`      |

## Linting

[ESLint](https://eslint.org) uses the
[neostandard](https://github.com/neostandard/neostandard) config in
`eslint.config.js`. Use `make fix` rather than formatting code by hand.

## Type-checking

`tsc` checks the types in `src/` and `test/` against the version of Pi pinned in
`package.json`. It emits nothing.

## Tests

Tests use the [Node.js test runner](https://nodejs.org/api/test.html)
(`node:test` and `node:assert`), which runs the TypeScript files directly. There
is no test framework to install, and no build step. See
[ADR 0002](../decisions/0002-run-typescript-source-directly/README.md).

Test files are in `test/`, mirroring the layout of `src/`, and are named
`*.test.ts`. They MUST NOT go in `src/`, because the installer copies everything
in an extension's directory.

```sh
./run/test            # Run all tests once.
./run/test --watch    # Re-run on change.
```

## Pi version drift

The type-checker and the tests use the version of Pi pinned in `package.json`,
but the extensions run in the version you have installed. `make drift` fails if
the two differ.

To fix it, update the pin to the installed version, then run `make check` again:

```sh
npm install --save-dev --save-exact @earendil-works/pi-coding-agent@<version>
```

`role-switcher` mirrors some of Pi's internals, so it also needs a manual check
against each new version. See
[ADR 0006](../decisions/0006-roles-as-prompt-files/README.md).

The check is skipped if Pi isn't installed, so it does nothing in CI.

## Shell scripts

`make check` doesn't cover the shell scripts. After changing one, run
[ShellCheck](https://www.shellcheck.net):

```sh
shellcheck run/check run/drift run/fix run/format run/install run/lint \
  run/test run/typecheck run/inc/fn/*.sh run/inc/var/*.sh
```

## EditorConfig

The `Lint EditorConfig` workflow checks every file against `.editorconfig`. To
run the same check locally, install
[editorconfig-checker](https://github.com/editorconfig-checker/editorconfig-checker)
and run `ec`. Indent sizes aren't checked, because the checker rejects the
hanging indents used in block comments.
