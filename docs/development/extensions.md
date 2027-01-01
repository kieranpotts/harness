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

The extensions are not versioned. There are no release tags, version numbers, or
changelog. The latest commit on the default branch is the only supported state.
See [ADR 0003](../decisions/0003/README.md).
