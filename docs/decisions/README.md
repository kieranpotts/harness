# 📜 Architecture decision records

This is a permanent, append-only archive of every significant technical decision
made about this project, including ideas that were ultimately rejected.

An ADR covers a technical decision — _how_ the extensions are built. _What_ each
extension does is documented in its own `README`, under
[`src/extensions/`](../../src/extensions/).

## Structure

One file per decision, numbered in the order the decisions were made.

```plaintext
decisions/
├── TEMPLATE.md         # The starting point for a new record.
└── 0001-<slug>/        # One decision.
    ├── README.md       # The decision record itself.
    └── …               # Diagrams and other materials referenced from the README.
```

An ADR's index number is unique and permanent.

## Lifecycle

```plaintext
PROPOSED ──> ACCEPTED ──> SUPERSEDED
    │
    └──────> REJECTED
```

A record is written as `PROPOSED`, reviewed via a pull request, and merged once
it is `ACCEPTED` or `REJECTED`.

Once merged, the document is immutable. Only the value of a merged report's
`Status` field may later be changed to `SUPERSEDED`, with a pointer added to
the newer decision record that overrides it.

To revisit a past decision, write a new record. Do not edit an old one.

## Index

- [0001 Extension installation](./0001-extension-installation/README.md)
- [0002 Run the TypeScript source directly](./0002-run-typescript-source-directly/README.md)
- [0003 No versioned releases](./0003-no-versioned-releases/README.md)
