# `role-switcher`

Use `/role` to change Pi's system prompt mid-conversation. For example, ask a
`product-manager` to define requirements, then switch to a `software-architect`
to design a solution in the same session.

```plaintext
/role
┌ Pick a role: ─────────────────────┐
│ — none — (Pi's default prompt)    │
│ code-reviewer                     │
│ computer-programmer               │
│ product-manager                   │
│ software-architect                │
│ software-tester                   │
│ technical-lead                    │
│ technical-writer                  │
└───────────────────────────────────┘
```

The role replaces the opening of Pi's default system prompt, which tells the
model that it is a coding assistant. Pi then adds the rest of its prompt as
usual, including the following sections.

| Section           | Contents                                                     |
| ----------------- | ------------------------------------------------------------ |
| `tools`           | Active tools for which Pi supplies descriptions.             |
| `rules`           | Pi's rules, and those of each tool, with duplicates removed. |
| `addendum`        | Additional instructions, eg. from `--append-system-prompt`.  |
| `project_context` | Instructions from files such as `AGENTS.md`.                 |
| `skills`          | Pi's skill descriptions, when `read` or `bash` is available. |
| `model`           | The name of the current model.                               |
| `cwd`             | The current directory.                                       |
| Other sections    | Any added by other extensions, eg. the list of MCP servers.  |

A role also replaces a custom prompt from `SYSTEM.md`.

The extension omits Pi's own documentation references. If you want to reinstate
these to the system prompt, you can simply add them to your custom role
definitions.

## Installing

From the repository root, run the following command.

```sh
make install ARGS=role-switcher

# Or
./run/install role-switcher
```

Use `/reload` in an existing Pi session. The installer copies the seven roles
in `src/roles/` to `~/.pi/roles/`, but skips files that already exist there.

After installing, edit the `provider` and `model` config in each file in
`~/.pi/roles/`, else delete both lines if you don't want the role to be
associated with any particular model.

## Usage

| Command        | Effect                                                    |
|----------------|-----------------------------------------------------------|
| `/role`        | List available roles and open the menu.                   |
| `/role <name>` | Select a role by name. Press Tab to complete the name.    |
| `/role none`   | Clear the role, reverting to Pi's built-in system prompt. |

Press Esc to keep the current role. Clearing a role leaves its model, thinking
level, and tools in place.

## Defining a role

Create a Markdown file in either directory listed below. The filename without
`.md` extension is the role name, and the body supplies its system prompt.

For example, save the following as `code-reviewer.md` to define a reviewer with
read-only tools.

The YAML front-matter is optional.

```markdown
---
tools: [read, grep, find, ls]
---

You are a meticulous code reviewer.
```

Pi searches for role configuration in these directories, in this order.

| Location           | Scope                                              |
|--------------------|----------------------------------------------------|
| `~/.pi/roles/*.md` | Yours, available in every project.                 |
| `.pi/roles/*.md`   | The project's, relative to Pi's working directory. |

Pi reads the active role's system prompt on every turn. Simply edit the body and
send another message to try the new prompt — the change is picked up
immediately.

After editing the front-matter, run `/role <name>` again to apply the changes.

## Role settings

Each setting is optional. Omit a setting to keep its current value when
switching roles.

| Key        | Example                         | Effect                                                                              |
|------------|---------------------------------|-------------------------------------------------------------------------------------|
| `tools`    | `tools: [read, grep, find, ls]` | Replaces the active tool set.                                                       |
| `thinking` | `thinking: high`                | Sets the thinking level: `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. |
| `provider` | `provider: anthropic`           | Switches model provider. Requires `model` to be set, too.                           |
| `model`    | `model: claude-sonnet-5`        | Switches models. Requires `provider` to be set, too.                                |

The extension ignores unknown values. It warns about problems such as an
invalid thinking level or a missing provider, but still goes ahead and activates
the role's system prompt.

For the tools list, use the exact names of tools registered in your session. If
only some of the tool names are recognized, it will enable those and warn you
about the rest. `tools: []` explicitly disables all tools.

Model and thinking settings last for the current session, and Pi restores them
when you resume it. They don't change your defaults for new sessions.

The selected role is persisted across sessions. Switching sessions reloads the
previous role for the new session. Resuming a prior session restore's the role's
system prompts, but does not reapply front-matter rules (thus it will not change
the model selection back to the role's default choice). Run `/role <name>` again
to reapply those settings.

## Limits

- **Some models keep the original prompt when you switch mid-session.** Some
  models accept system messages in the middle of a conversation. For those, Pi
  leaves the original prompt in place and sends the new role as an update. The
  model is told that the role has changed, but it can still see the old one. To
  give the model only one identity, select a role before your first message.

- **The tool list can be one message behind.** If another extension turns on a
  tool as you send a message, the role's prompt doesn't list that tool, or
  include its rules, until your next message. The model can still use the tool.

- **It needs a recent version of Pi.** The extension is tested with the version
  of Pi pinned in this repository's `package.json`. Older versions may ignore
  the role.
