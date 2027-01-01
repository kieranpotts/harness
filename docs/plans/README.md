# 🗺️ Delivery plans

Use a delivery plan to sequence large units of work.

## Structure

Copy [the plan template](./TEMPLATE.md) to `docs/plans/<slug>/README.md`.
Replace the example tasks and graph with the work needed for this plan.

```plaintext
plans/
├── TEMPLATE.md       # The starting point for a new plan.
└── <slug>/           # One plan.
    ├── README.md     # The plan itself.
    └── …             # Supporting files, eg. session transcripts.
```

The slug is the plan's permanent identity.

## Lifecycle

```plaintext
DRAFT ──> PLANNED ──> IN PROGRESS ──> DONE
            │             │
            └─────────────┴────────> ABANDONED
```

A plan is a mutable working document while it is open, and becomes immutable
once it is done or abandoned.

Keep the task breakdown and dependency graph current — adding, dropping, and
re-sequencing tasks — as reality unfolds.
