# Repository settings

The **Apply GitHub Settings as Code**, in `.github/workflows/`, applies
the `.github/settings.yml` whenever a push to the default branch changes that
file. You can also run it manually from GitHub Actions.

The workflow needs a token with permission to administer this repository.
The built-in `GITHUB_TOKEN` lacks that permission.

1.  Create a fine-grained personal access token in a GitHub account associated
    with a code owner of this repository. Grant the following repository
    permissions.

    - **Administration** — write

    - **Contents** — read

    - **Other permissions** — Grant write access only for features that
      `settings.yml` manages, such as issues, environments, or Pages.

2.  Save the token as a repository secret named `ADMIN_TOKEN`.

3.  Run the workflow manually and verify that it applies the settings.
