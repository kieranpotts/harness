# Pi

Personal and experimental extensions for the [Pi coding agent](https://pi.dev).
Each extension is a TypeScript module that hooks into Pi's lifecycle events.

Extensions live under `src/extensions/<name>/` and are installed into Pi's
extensions directory (`~/.pi/agent/extensions/`) by `run/install`, which copies
each extension directory verbatim. Pi runs the source TypeScript directly –
there is no build step.

> [!IMPORTANT]
> The capitalized words REQUIRED, MUST, MUST NOT, RECOMMENDED, SHOULD,
> SHOULD NOT, OPTIONAL, and MAY are to be interpreted as described in
> [IETF RFC 2119](https://www.ietf.org/rfc/rfc2119.txt).

## Tech stack

- **TypeScript**, run directly by Pi and by Node's native type stripping – no
  compile or bundling step. Type checking is a separate gate (`tsc --noEmit`).

- **Node.js 22.18+** for the tooling and the built-in test runner.

- **ESLint** with [**neostandard**](https://github.com/neostandard/neostandard)
  style enforced.

- **Bash** for the `run/` scripts, with **ShellCheck** for static analysis.

- The **pre-commit** framework for commit validation.

## Project structure

- **`src/extensions/<name>/index.ts`** — An extension's entry point, with a
  default-exported factory `(pi: ExtensionAPI) => void`. Helper modules
  (eg. `messages.ts`) sit alongside it and are imported with explicit
  `.ts` extensions.

- **`test/extensions/<name>/`** — Tests for the Node test runner, mirroring the
  `src/extensions/` layout (`*.test.ts`). Kept out of `src/` so the installer
  never ships them.

- **`src/roles/<name>.md`** — Seed role definitions for `role-switcher`, copied
  to `~/.pi/roles/` by `run/install`. Data, not code. Each file's body becomes
  a system prompt verbatim, optionally preceded by a YAML frontmatter block
  declaring model, thinking level, and tools. Deliberately kept outside of
  `src/extensions/` — the installer copies an extension directory wholesale,
  so seeds kept there would ship into `~/.pi/agent/extensions/` as dead weight.

- **`run/`** — Dev scripts: `install`, `lint`, `fix`, `format`, `typecheck`,
  `test`, `drift`, and `check`.

- **`tsconfig.json`** — TypeScript config for the `noEmit` type-check (NodeNext,
  strict, `.ts` import extensions allowed). Not a build config.

- **`run/inc/fn/`** — Shared shell helpers (status printers, banners, extension
  install and list helpers).

- **`run/inc/var/`** — Shared shell variables (ANSI codes).

- **`eslint.config.js`**, **`package.json`** — Lint configuration and the `npm`
  script aliases.

- **`.github/workflows/`** — CI workflows.

- **`docs/development/`** — Developer documentation.

- **`docs/decisions/`** — Architecture decision records (ADRs).

## Documentation

- Each extension has a `README.md` in its own directory. It is the user
  documentation, and it MUST be updated when the extension's behavior changes.

- [**ADRs**](./docs/decisions/README.md) record why the extensions are designed
  as they are. Read the relevant ones before you change the design of an
  extension or the installer. Merged ADRs are immutable. To change a decision,
  write a new ADR.

- Use [**committing**](./docs/development/committing.md) for the commit message
  format, and [**testing**](./docs/development/testing.md) for the checks.

## Tools

- **`make install`** — Install all extensions into `~/.pi/agent/extensions/`. To
  install named extensions, or to use `--list` or `--help`, run
  `./run/install [name…]` directly.

- **`make lint`** — Lint with ESLint.

- **`make fix`** — Auto-fix lint problems with ESLint.

- **`make typecheck`** — Type-check with `tsc --noEmit`. To forward extra args,
  eg. `--watch`, run `./run/typecheck` directly.

- **`make test`** — Run the test suite. To forward extra args to `node --test`,
  eg. `--watch`, run `./run/test` directly.

- **`make drift`** — Check that the installed version of Pi matches the version
  pinned in `package.json`. Skipped if Pi is not installed, eg. in CI.

- **`make check`** — Run the linter, then the type-check, then the tests, then
  the drift check. CI runs the same script, and this is the command to run
  before committing.

- **`shellcheck run/install run/lint run/fix run/format run/test run/drift run/check run/typecheck run/inc/**/*.sh`**
  — Lint the shell scripts.

- **`make format`** — Format the Markdown files, in place. To format only some
  files, run `./run/format <file>...` directly.

The `lint`, `fix`, `typecheck`, `test`, `drift`, and `check` scripts are also
exposed as `npm run` aliases.

## Rules

- MUST author each extension as a directory `src/extensions/<name>/` with an
  `index.ts` entry point that default-exports a factory function
  `(pi: ExtensionAPI) => void`.

- MUST import Pi's types from `@earendil-works/pi-coding-agent`, and import
  local helper modules with their explicit `.ts` extension – both Pi and Node's
  type stripping require it.

- MUST open each extension's `index.ts` with a doc comment (`/** … */`) whose
  first paragraph is a short, user-facing summary of the extension. The
  installer discovers extensions from `src/extensions/`, and `--list` prints
  this paragraph as the description. No other registration is needed.

- MUST keep tests under `test/extensions/<name>/`, mirroring the
  `src/extensions/` layout, and never inside `src/`, because `run/install`
  copies each extension directory verbatim and would otherwise ship them.

- MUST NOT import from one extension into another. Each is installed on its own.
  Where two need the same code, duplicate it and add a test that the copies
  match.

- MUST run `make format` and `make check`, and get a clean pass, before
  committing. CI runs `check` on every push and pull request.

- SHOULD avoid `as never` / `as any` at the `registerTool` and event-handler
  seams. Where Pi's types expect a TypeBox `TSchema` but a plain JSON Schema is
  passed at runtime, an escape hatch is sometimes unavoidable. Keep it to the
  single seam, comment why, and never use it to silence a genuine type error
  in the surrounding logic.

- MUST conform to the neostandard style enforced by ESLint. Run `make fix`
  rather than formatting by hand.

- MUST keep the `run/` shell scripts strict (`set -euo pipefail`) and passing
  ShellCheck.

- SHOULD keep pure, testable logic in helper modules (eg. `messages.ts`) so it
  can be unit-tested without faking the `ExtensionAPI`.

- MUST hard-wrap Markdown at 80 columns, except for tables and long URLs.
  `make format` does this.

- The root [`README`](./README.md) is for _users_ of the extensions. Material
  for developers and maintainers MUST NOT be included there. It belongs in
  [`docs/development/`](./docs/development/README.md).

- Agents SHOULD use `tmp/` at the repository root as their scratchpad. Create
  the directory as needed. Git ignores its contents.

## References

The following technical standards (TS) govern this project. Fetch and ingest
the relevant standards as-and-when required for the task at hand.

- [**TS-9: Version Control**](https://kieranpotts.com/standards/009/AGENTS.md)
- [**TS-26: Technical Writing Style Guide**](https://kieranpotts.com/standards/026/AGENTS.md)
- [**TS-27: Markdown**](https://kieranpotts.com/standards/027/AGENTS.md)
- [**TS-32: Bash**](https://kieranpotts.com/standards/032/AGENTS.md)
- [**TS-36: ECMAScript (JavaScript/TypeScript)**](https://kieranpotts.com/standards/036/AGENTS.md)
- [**TS-60: GitHub Actions**](https://kieranpotts.com/standards/060/AGENTS.md)
- [**TS-62: Make**](https://kieranpotts.com/standards/062/AGENTS.md)
