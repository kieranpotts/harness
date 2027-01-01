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
- [0004 Limit this repository to at-keyboard use](./0004-at-keyboard-scope/README.md)
- [0005 Confirm mutating and sensitive tool calls](./0005-confirm-mutating-tool-calls/README.md)
- [0006 Define roles as Markdown files that replace the system prompt](./0006-roles-as-prompt-files/README.md)
- [0007 Apply a role's settings once, on selection](./0007-apply-role-settings-once/README.md)
- [0008 Replace `bash` with a shell-free command runner](./0008-shell-free-bash/README.md)
