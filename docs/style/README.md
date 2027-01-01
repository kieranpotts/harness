# 🎨 Style guide

The coding conventions and other style rules that are unique to this project.

General conventions are set by the technical standards listed in
[`AGENTS.md`](../../AGENTS.md). Where they conflict with this guide, this guide
takes precedence. Rules that a tool can enforce are in that tool's
configuration, and aren't repeated here.

> [!IMPORTANT]
> The capitalized words REQUIRED, MUST, MUST NOT, RECOMMENDED, SHOULD,
> SHOULD NOT, OPTIONAL, and MAY are to be interpreted as described in
> [IETF RFC 2119](https://www.ietf.org/rfc/rfc2119.txt).

## Environment variables

- Environment variables that configure an extension MUST be named
  `KP_PI_<EXTENSION>_<SETTING>`, eg. `KP_PI_COMMAND_GATE_FENCE`. The prefix
  keeps them apart from Pi's own variables, which start with `PI_`.

- In TypeScript, the name of each environment variable MUST be defined once
  only, in a constant with an `_ENV` suffix. These SHOULD be defined at the
  top of each extension's `index.ts`. Helper modules MUST NOT read
  `process.env`. Instead, `index.ts` MUST pass the values to them as arguments,
  so the helpers can be tested without changing the environment.

  ```ts
  /**
   * Comma-separated directory paths to block. Use `none` to disable fencing.
   */
  const FENCE_ENV = 'KP_PI_COMMAND_GATE_FENCE'
  ```

- Every environment variable MUST be optional. A blank value MUST behave as if
  the variable were unset. Where users need to turn a setting off, the
  extension SHOULD accept an explicit `none` value.

- Lists MUST be comma-separated. Empty entries, and spaces around entries, MUST
  be ignored.

- Every variable MUST be documented in
  [environment variables](../development/environment-variables.md) and in the
  extension's `README.md`.

## Naming

- Pi extensions MUST be named in kebab case. The same name MUST be used for the
  directories under `src/extensions/` and `test/extensions/`, and in the title
  of the extension's `README.md`.

- Constants for fixed settings MUST be in upper snake case. The name of a
  duration MUST include its unit, eg. `CONFIRM_TIMEOUT_MS`.

- Prose and messages SHOULD use the spellings "allow-list" and "front-matter".
  Identifiers SHOULD use `allowlist` and `frontmatter`.

## Comments

- Every module MUST open with a doc comment that explains its purpose.

- In `index.ts`, the first paragraph is the description that the installer
  prints. It MUST be written for users, and SHOULD be one sentence that starts
  with a third-person verb, eg.
  `Asks before writes, edits, and calls that name sensitive files.`

- Elsewhere, comments that describe what the code does SHOULD use the
  imperative, eg. "Classify a command", not "Classifies a command".

- Doc comments (`/** … */`) MUST be used for modules and declarations only,
  including interface members. All other comments MUST use `//`, including those
  that run over several lines and those on event handlers. Plain block comments
  (`/* … */`) MUST NOT be used.

- Where code works around Pi's behavior, a comment SHOULD explain the reason and
  name the part of Pi it depends on. This shows what to check when Pi is
  upgraded.

## Errors and checks

- Extensions MUST check `ctx.hasUI` before opening a dialog or a menu, and MUST
  handle the case where there is no UI.

- Helper modules SHOULD return problems as values instead of throwing, and leave
  `index.ts` to report them. For example, `parseRole` returns a list of
  `problems` alongside the parsed role.

- A problem in one optional setting SHOULD NOT stop the rest from working. The
  extension SHOULD warn the user and carry on.

- Reasons and problems SHOULD be lowercase fragments with no final period, eg.
  `unbalanced quotes in command`. They are joined to a prefix, such as
  `Denied:`, before they are shown.

## Duplicated code

Extensions can't import from each other, so some code may be duplicated (see
[ADR 0001](../decisions/0001/README.md)). Where duplicate logic must be
maintained across similar extensions, follow these rules.

- Each copy MUST have a comment that says so, and names the other copies.

- There MUST be a test that fails if the copies in this repository diverge. The
  `SENSITIVE_PATTERNS` test in `command-gate` is an example.

## Tests

- Tests SHOULD stub only the parts of Pi's API that the code uses. Helper
  modules SHOULD narrow the parameter type with `Pick`, eg.
  `Pick<ExtensionAPI, 'setModel'>`, so that the stub is still checked against
  Pi's types.

- Tests MUST NOT read or write the developer's own `~/.pi/`. They SHOULD
  use a temporary directory, and MUST point `HOME` at it where the code looks up
  the home directory.

## Extension READMEs

- The title MUST be the extension's name, in backticks. It SHOULD be followed by
  a summary of what the extension does, then an "Installing" section.

- Known gaps and caveats SHOULD be listed in a "Limits" section. For the gates,
  this MUST include anything a user might wrongly assume is blocked.

## Shell scripts

- Scripts in `run/` MUST be named after their `make` target, with no file
  extension. Files that are only sourced MUST go in `run/inc/`, with a `.sh`
  extension.

- Each script MUST start with a comment that says what it does. The comment
  SHOULD show the script's usage as a `make` command, eg.
  `Usage: make lint [ARGS="eslint-options"]`.

- Each shared function SHOULD have a comment above it that starts with its name
  and a summary, then lists any arguments and return values.

  ```bash
  # print_success - Report a successful operation.
  #
  # Arguments:
  #   $1 - Message to print.
  #
  ```
