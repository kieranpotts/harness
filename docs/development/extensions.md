# Extensions

The [Pi extension docs](https://pi.dev/docs/latest/extensions) are the primary
reference for writing extensions — the `ExtensionAPI`, lifecycle events, custom
tools, commands, and UI. This page covers the conventions specific to this
repository.

## Layout

Each extension lives in its own directory under `src/extensions/`, with an
`index.ts` entry point. Its tests live under `test/extensions/<name>/`.

```plaintext
src/
├── extensions/
│   └── <name>/
│       ├── README.md    # User documentation.
│       ├── index.ts     # Entry point. Default-exports a factory function.
│       └── *.ts         # Helper modules.
└── roles/
    └── <name>.md        # Seed roles for `role-switcher`.
test/
└── extensions/
    └── <name>/
        └── *.test.ts
```

Keep `index.ts` thin. Put logic in helper modules, as pure functions where
possible, so extensions can be unit tested without needing to fake Pi's
`ExtensionAPI`.

An extension MUST NOT import from another extension. Each one is installed on
its own and MUST NOT depend on any other extensions being installed. See
[ADR 0001](../decisions/0001/README.md).

## Adding an extension

`make install` installs every directory under `src/extensions/` that contains
an `index.ts` file. Keep unfinished extensions off the default branch, so other
users don't install them.

Start `index.ts` with a doc comment. Write one short sentence for users in
the first paragraph. The installer displays it in `make install ARGS=--list`.
Separate implementation notes with a blank line.

```ts
/**
 * Replaces the default "Working..." status with humorous messages.
 *
 * The installer omits this paragraph from the listing.
 */
```

Write a `README.md` in the extension directory and link to it from the
[root README](../../README.md).

## Trying out changes

Pi runs the installed copy. Reinstall the extension after each source change.
For example, to try changes to `role-switcher`, run the following command.

```sh
make install ARGS=role-switcher
```

Then enter `/reload` in Pi to load the new copy.

## Versioning

The extensions are versioned together, as a bundle. This is only a convenience —
to track a meaningful, high-level changelog of the project's evolution. A
version number makes no promise about stability, compatibility, or support.
The latest commit on the default branch is still the only supported state, and
`make install` still installs whatever is checked out.

See [ADR 0009](../decisions/0009/README.md).

Record notable changes under `[Unreleased]` in the
[changelog](../../CHANGELOG.md) as you make them. Write for users of the
extensions, and leave out internal changes.

To mark a new version, commit all other changes, then run the following command.

```sh
make version
```

The script prompts for a version number. It moves the `[Unreleased]` entries
under a dated heading, commits the changelog, and creates an annotated tag such
as `v1.2.3`. It doesn't push. Push the commit and the tag when you're ready.

```sh
git push --follow-tags
```

The changelog and the Git tags record the version numbers. The `version` field
in `package.json` is an unused placeholder, because the package is never
published.
