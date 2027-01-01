# Run the TypeScript source directly

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-05-30
- **PR** — N/A

## Status

ACCEPTED

## Context

Extensions are written in TypeScript. Pi runs `.ts` files directly. It doesn't
need compiled JavaScript.

Node.js can also run TypeScript directly by stripping the type annotations. It
does this by default from version 22.18.

The extensions are small and have no runtime dependencies other than Pi and
Node's standard library.

## Decision

The TypeScript source will be shipped as-is. There will be no compilation or
bundling steps.

**Tests** will use Node's built-in test runner, which runs the `.ts` files
directly. A test framework is not needed.

**Type-checking** will be a separate check, `tsc --noEmit`.

**Local imports** will need to include the `.ts` extension (Node's
type stripping requires this).

## Consequences

The installed code will match the source. To try a change, run `make install`
and then enter `/reload` in Pi.

Development environments will need Node 22.18 or newer. Code will be limited to
TypeScript syntax that can be stripped, so features that generate code, such as
enums and parameter properties, can't be used.

Node and Pi resolve imports differently, so passing tests alone cannot prove
that an extension loads in Pi. Type-checking uses the version of
`@earendil-works/pi-coding-agent` pinned in `devDependencies` in
`package.json`. A separate check will detect drift between that version and
the installed version of Pi.

## Alternatives

**Compile or bundle to JavaScript.** This would allow all TypeScript syntax and
runtime dependencies. But neither is needed right now. Until they are, there's
no strong case for adding a build step.

**A test framework, such as Vitest or Jest.** These have more features, but
Node's test runner does everything the current test suite needs, without another
dependency.

## References

- [Node.js: Running TypeScript natively](https://nodejs.org/api/typescript.html)
