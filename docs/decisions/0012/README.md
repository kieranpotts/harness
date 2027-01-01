# Let skills suggest a role

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2027-01-01
- **Decision date** — Pending
- **PR** — N/A

## Status

PROPOSED

Extends [0011](../0011/README.md), which remains in force.

## Context

We introduced the `role switcher` extension in [ADR 0006](../0006/README.md),
so users could change Pi's identity mid-session with the `/role` command. A role
can optionally set the model and thinking level.

But to use the `code-reviewer` role for an audit, the user has to remember to
run `/role code-reviewer` before `/skill:audit`.

If skills were configured with recommended roles, we could have Pi automatically
load the recommended role (and associated model and thinking level) when a skill
is used.

## Decision

Let a skill suggest a role in its `SKILL.md` front-matter. For example,
the audit skill could include the following YAML.

```yaml
metadata:
  role: code-reviewer
```

The Agent Skills specification allows custom keys under `metadata`. Pi ignores
them. Skills without `metadata.role` work as before. Pi and other agent
harnesses that do not have equivalent functionality to the "role switcher"
will ignore the field and do nothing new.

The role switcher selects the role when the user runs `/skill:audit` or the
model reads the registered skill's `SKILL.md`.

The switch works like `/role code-reviewer`, with two exceptions.

- If the role is already active, the user keeps any changes they made to the
  model or thinking level.

- If the role is missing, the extension warns the user and keeps the current
  role.

The role stays active until the user or another skill changes it.

## Consequences

A skill can change the model and therefore the cost of a session. The extension
notifies the user whenever it switches roles. Switching mid-conversation also
invalidates the prompt cache.

When the model loads a skill mid-run, the new role applies from the next
request. Pi checks the model and thinking level on every request, but builds
the system prompt only once per run. The extension uses `context_with_system`
to replace the identity until Pi rebuilds the prompt on the next run
(see [ADR 0010](../0010/README.md)).

This depends on the order of Pi's events. Tests use a real Pi session with a
scripted model to catch changes when Pi is upgraded.

## Alternatives

- **Keep a separate list of skills and roles.** The list could fall out of
  date as skills change.

- **Restore the previous role when the skill finishes.** Pi doesn't signal when
  a skill ends. Follow-up questions often need the same role anyway.

- **Wait until the next run to change the prompt.** The model may have finished
  the task by then.

- **Include the role in the `read` result.** The model would see two identities,
  with the original one still in the system prompt.
