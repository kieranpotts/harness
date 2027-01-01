# Version the extensions as a bundle

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2027-01-01
- **Decision date** — 2027-01-01
- **PR** — N/A

## Status

ACCEPTED

Supersedes [0003](../0003/README.md).

## Context

[ADR 0003](../0003/README.md) ruled out release tags, version numbers, and a
changelog, leaving the commit log as the only record of what changed.

Most commits are small steps, housekeeping, or documentation edits. This means
there's a lot of noise from `git log`. It doesn't give a clear picture of how
the project has evolved.

## Decision

The extensions will be versioned together, as a collection. A hand-maintained
`CHANGELOG.md` will describe notable changes for users of the extensions.
`make version` will move its unreleased entries under a new version number,
commit the changelog, and create an annotated Git tag.

This is only a convenience. The purpose is to track a meaningful, high-level
changelog of the project's evolution. A version number will make no promise
about stability, compatibility, or support. The latest commit on the default
branch will remain the only supported version.

## Consequences

The changelog gives a readable history of the project, and each tag marks a
notable point in it.

The maintainer has to keep the changelog up to date by hand.

There is still no release pipeline, and no package is published. A change is
available as soon as it is pushed to the default branch.

Installed extensions still don't record which version they came from.

Users may assume that version numbers imply stability. The `README` and the
changelog itself say that they don't.

## Alternatives

**Keep the commit log as the only record.** This needs no upkeep, but it buries
the changes that matter among the ones that don't.

**Version each extension separately.** This would show exactly which extensions
changed, but it would need several changelogs and tag series — higher
maintenance costs that are not justified for this project.
