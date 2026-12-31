# Extensions

The [Pi extension docs](https://pi.dev/docs/latest/extensions) are the primary
reference for writing extensions — the `ExtensionAPI`, lifecycle events, custom
tools, commands, and UI. This page covers the conventions specific to this
repository.

## Layout

Each extension lives in its own directory under `src/extensions/`, with an
`index.ts` entry point. Its tests are in a matching directory under `test/`.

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
possible, so it can be tested without faking Pi's `ExtensionAPI`.

An extension MUST NOT import from another extension. Each one is installed on
its own. See
[ADR 0001](../decisions/0001-self-contained-extension-directories/README.md).

## Adding an extension

The installer discovers extensions from disk. Every directory in
`src/extensions/` that has an `index.ts` is available to install, and is
included when `./run/install` is run without arguments. There is no list to add
it to, so keep unfinished extensions off the default branch.

Start `index.ts` with a doc comment. `./run/install --list` prints its first
paragraph as the extension's description, so keep that to one short sentence,
written for users. Leave a blank line before any implementation notes:

```ts
/**
 * Replaces the default "Working..." status with humorous messages.
 *
 * Notes for maintainers go here, and are not printed.
 */
```

Also add the extension to the list in the root-level
[`README`](../../README.md).

## Trying out changes

Pi runs the installed copy, not the source in this repository. Reinstall the
extension after each change:

```sh
./run/install <name>
```

Then use the `/reload` prompt in Pi to load the new copy.

## Versioning

The extensions are not versioned. There are no release tags, version numbers, or
changelog. The latest commit on the default branch is the only supported state.
See [ADR 0003](../decisions/0003-no-versioned-releases/README.md).
