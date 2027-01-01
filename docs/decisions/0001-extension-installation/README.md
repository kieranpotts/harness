# Install each extension as a self-contained directory

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-05-30
- **PR** — N/A

## Status

ACCEPTED

## Context

Pi discovers a user's extensions in `~/.pi/agent/extensions/`. An extension can
be a single `.ts` file, or a directory with an `index.ts` entry point.

## Decision

The installer will work only with extensions formed from a directory,
`src/extensions/<name>/`, with an `index.ts` entry point at its root.

`run/install` will copy the whole directory verbatim to
`~/.pi/agent/extensions/<name>/`. No build step is required.

An update will simply replace the whole installed directory.

Extensions will be automatically discovered by the installer from disk. Every
directory in `src/extensions/` that has an `index.ts` will be made available to
install, whether or not the extension is under development.

**Tests** will be kept separately, in `test/extensions/<name>`, so they are not
installed with the source files.

Extensions will be independent of each other. No extension will import another.
This means extensions can be added and removed individually.

## Consequences

An extension can be composed of as many modules as it needs. Regardless of how
an extension is constructed, all extensions are installed with a single `cp -R`
command.

Code that two extensions need will have to be duplicated. If two extensions
share logic, that logic will have to be kept synchronized manually. Drift is a
real risk, if two or more extensions cover similar ground. The solution is to
keep similar logic bundled in a single extension.

Installed copies will go stale if they are not explicitly updated to reflect
the latest changes to the source files.

An unfinished extension will be installed by default as soon as it has an
`index.ts`. The solution is to keep unfinished extensions off the default
branch.

## Alternatives

**A shared module for common code.** One extension would then have to import
files from outside its own directory, and Pi does not guarantee that they are
there.
