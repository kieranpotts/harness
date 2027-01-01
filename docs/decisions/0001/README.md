# Install each extension as a self-contained directory

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-05-30
- **PR** — N/A

## Status

ACCEPTED

## Context

Pi discovers a user's extensions in `~/.pi/agent/extensions/`. An extension can
be a single `.ts` file or a directory with an `index.ts` entry point.

## Decision

The installer will recognize each directory under `src/extensions/` that
contains an `index.ts` entry point.

`make install` will copy each extension directory verbatim to
`~/.pi/agent/extensions/<name>/`. No build step is required.

An update will simply replace the whole installed directory.

The installer will discover extensions automatically, including any still
under development.

**Tests** will be kept separately, in `test/extensions/<name>`, so they are not
installed with the source files.

Extensions will be independent of each other. No extension will import another.
This means extensions can be added and removed individually.

## Consequences

An extension can contain as many modules as it needs. The installer copies
each extension with a single `cp -R` command.

Extensions that share logic will need separate copies of that code.
Maintainers must keep the copies in sync. Grouping related logic in a single
extension reduces the risk of drift.

Installed copies will go stale if they are not explicitly updated to reflect
the latest changes to the source files.

An unfinished extension will be installed by default as soon as it has an
`index.ts`. The solution is to keep unfinished extensions off the default
branch.

## Alternatives

**A shared module for common code.** One extension would then have to import
files from outside its own directory, and Pi does not guarantee that they are
there.
