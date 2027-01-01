# Gate PowerShell commands

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2027-01-01
- **Last updated** — 2027-01-01
- **Decision date** — N/A
- **PR** — N/A

## Status

DRAFT

## Summary

On Windows, Pi can now let a model run PowerShell commands. At this time,
neither of the `*-gate` extensions checks those commands. So models can freely
use PowerShell to change files, read secrets, or run any program without the
user's approval.

PowerShell commands should get the same protection as Bash commands.

## Outcome

- **Problem** — People install `command-gate` so that a model can't run an
  unfamiliar command without asking. If they also turn on Pi's PowerShell tool,
  that protection has a hole in it, and nothing warns them. `tool-gate` doesn't
  help, because it doesn't look at commands.

- **Goal** — A user who has installed `command-gate` can rely on it for every
  command that a model runs through Pi's own tools, whichever shell is in use.

- **Why now?** — Pi added the PowerShell tool in v0.84.3. The gap came to light
  when this project moved from Pi v0.82.0 to v1.12.0.

- **Success measure** — With `command-gate` installed, no PowerShell command
  from a model runs unless the gate allows it or the user approves it.

## Stakeholders

- **Users of Pi on Windows** who turn on the PowerShell tool. They are the only
  people exposed today.

- **The maintainer**, who decides whether to go ahead, and who would build and
  maintain it.

## Scope

**In-scope** — PowerShell commands that a model runs with Pi's PowerShell tool,
including those it runs from `codemode` scripts.

**Out-of-scope**

- Pi on Linux, macOS, and WSL. The tool can be turned on there, but it refuses
  to run.

- Commands that the user types into Pi directly.

- Tools from other extensions and MCP servers that run commands.

- Protection from a determined attacker. The gates are safeguards for someone
  at the keyboard, not a security boundary.

## Rules

1.  A PowerShell command from a model never runs without being checked.
2.  If the user doesn't approve a command that needs approval, it doesn't run.
3.  Users who don't turn on the PowerShell tool notice no difference.

## Examples

- **Rule 1, applies** — A model uses PowerShell to delete a folder. The user is
  asked first, or the command is refused.

- **Rule 1, doesn't apply** — The user types a command into Pi themselves. It
  runs as it does today.

- **Rule 2, applies** — The user is away from the keyboard, and doesn't answer
  the prompt within 60 seconds. The command doesn't run.

- **Rule 2, doesn't apply** — The gate allows a command without asking. There is
  no prompt to answer, so it runs straight away.

- **Rule 3, applies** — A user on Linux updates `command-gate`. Bash commands
  are checked as before, and no PowerShell tool appears.

- **Rule 3, doesn't apply** — A user on Windows has the PowerShell tool turned
  on. After updating, they start to see prompts for its commands.

## Non-functional requirements

- **Security** — If a check can't be completed, or there is no way to ask the
  user, the command is refused.

- **Usability** — Prompts look and behave like those for Bash commands.

## Assumptions

- Some users of these extensions run Pi natively on Windows, with the PowerShell
  tool turned on. This is unconfirmed. If nobody does, a warning in the
  documentation may be enough.

- Users expect `command-gate` to cover every shell, not only Bash.

## Open questions

- Is anyone affected? For the maintainer. This blocks a decision.

- Should PowerShell commands be refused outright, always need approval, or be
  checked against an allow-list as Bash commands are? For the maintainer. This
  doesn't block a decision on whether to close the gap.

- Should the same allow-list apply to both shells? For the maintainer. This
  doesn't block a decision.

## Decision

Not yet decided.

## References

- [Pi on Windows](https://pi.dev/docs/latest/windows)
