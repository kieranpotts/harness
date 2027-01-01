# Changelog

<!-- Maintain this file by hand. Record notable changes under [Unreleased] as
they land on the default branch. The format is based on
<https://keepachangelog.com/en/1.1.0/>. -->

This is a high-level history of the extensions bundle. Version numbers mark
points in that history. They carry no promise of stability or support.

## [Unreleased]

**Added**

- The `command-gate` extension replaces Pi's `bash` tool with a runner that
  executes one program at a time, without a shell. It rejects shell control
  operators, and asks for approval before it runs a program that isn't on the
  allow-list or a command that names a sensitive file. You can extend the
  allow-list and fence off directories with environment variables.

- The `tool-gate` extension asks for approval before Pi calls a tool that
  changes files, such as `write` or `edit`, or any tool whose path arguments
  name a sensitive file.

- The `role-switcher` extension adds a `/role` command that changes the role Pi
  plays, at any point in a conversation. The role replaces the opening of Pi's
  system prompt, and Pi adds the rest as usual, including your project's
  instructions, skills, and MCP servers. Roles are Markdown files, and can also
  set the model and thinking level.

- A skill can suggest a role, with a `role` key under `metadata` in the
  front-matter of its `SKILL.md`. The `role-switcher` extension switches to that
  role automatically when the skill is loaded.

- Eight roles come with `role-switcher`: `code-reviewer`, `computer-programmer`,
  `general-assistant`, `product-manager`, `software-architect`,
  `software-tester`, `technical-lead`, and `technical-writer`.

- The `web-search` extension registers `web_search` and `web_fetch` tools that
  search the web and fetch pages through the local Ollama server's experimental
  web API. It replaces the third-party `@ollama/pi-web-search` package, and
  respects the standard `OLLAMA_HOST` environment variable.

- The `pickling-penguins` extension replaces Pi's "Working..." status with
  random messages.

- `make install` installs all the extensions, or only the ones you name. It
  installs the bundled roles only if you have no roles in `~/.pi/roles/`, so it
  never changes or adds to the roles you already have.

- The extensions are tested against Pi 1.12.0.
