# Limit this repository to at-keyboard use

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2026-12-31
- **Decision date** — 2026-07-30
- **PR** — N/A

## Status

ACCEPTED

## Context

The maintainer has developed Pi extensions that fall into two categories:

- Extensions used by humans during **at-keyboard** agent sessions.

- Extensions and other infrastructure to support **away-from-keyboard**
  workflows, such as model proxies, gated MCP servers, and the extensions
  that connect Pi to them.

## Decision

Each project will focus on one of these two use cases.

This repository has extensions for at-keyboard, AI-assisted development. All
these extensions will be designed to run in an out-of-the-box installation of
Pi, with a person watching the session. It is expected that many of these
extensions will be manually triggered by the user.

A separate project will provide containers, inference proxies, MCP servers,
and audit logs for unattended agents.

## Consequences

Installation of these extensions will be simpler. The only requirement is Pi.

But some code will inevitably be duplicated between the two projects.

None of the extensions in this repository will provide security boundaries. They
will all run inside Pi's own process, which itself may be running directly on
the host with the user's permissions.

## Alternatives

**Use the hardened harness for everything.** This is impractical for some
development tasks. By design, a hardened harness restricts what agents can
do. Depending on those restrictions, agents may be unable to run certain
tests or build steps.
