# GitHub configuration

<!-- Don't name this file README.md. GitHub will render it in place of the
root-level README from the project landing page. -->

GitHub inherits issue and pull request templates from `kieranpotts/.github`.
This repository defines its own settings in the following files.

- [**CODEOWNERS**](./CODEOWNERS) — Assigns reviewers by file path.

- [**dependabot.yml**](./dependabot.yml) — Automated dependency updates. Must be
  named `dependabot.yml` — GitHub does not recognize the `.yaml` spelling used
  by the workflow files.

- [**settings.yml**](./settings.yml) — Repository configuration, applied by the
  `apply-gh-settings-as-code` workflow when the file changes on `latest/dev`.

- [**workflows/**](./workflows/) — GitHub Actions workflows.

Third-party actions are pinned to a commit SHA, with the corresponding version
in a trailing comment. Actions published from `kieranpotts/actions` are tracked
by branch instead, so that consuming repositories pick up changes immediately.
