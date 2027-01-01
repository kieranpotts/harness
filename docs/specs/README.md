# 📋 Requirements specification

[The specification](./SPECIFICATION.md) describes what users and models can
expect from the harness infrastructure, and what happens when users install or
update them. Keep it in sync with the code at the same revision.

A proposal explains why a behavior or quality should change. Link the
originating [product idea](../ideas/README.md) if there is one. Record
technical decisions in [ADRs](../decisions/README.md). Use a
[delivery plan](../plans/README.md) to sequence the work across issues.

## Structure

Copy [the proposal template](./TEMPLATE.md) to
`docs/specs/<slug>/README.md`.

```plaintext
specs/
├── SPECIFICATION.md  # The living specification. Updated in place.
├── TEMPLATE.md       # The starting point for a new proposal.
└── <slug>/           # One proposal.
    ├── README.md     # The proposal itself.
    └── …             # Supporting files, eg. sample tool calls.
```

The slug is the proposal's permanent identity.

## Lifecycle

```plaintext
DRAFT ──> PROPOSED ──> ACCEPTED ──> RELEASED ──> SUPERSEDED
              │
              └──────> REJECTED
```

Open a pull request with the proposal and the corresponding changes to
`SPECIFICATION.md`. Merge accepted changes alongside their implementation.
For a rejected proposal, revert the specification edits before merging.

Keep merged proposals as a permanent record. If a later proposal replaces
one, mark the earlier proposal `SUPERSEDED` and link to its replacement.
