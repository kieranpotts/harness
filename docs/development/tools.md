# Tools

Run `make` or `make help` from the repository root to list the available
development tools. Each development target calls a script of the same name
in `run/`.

Use `ARGS` to pass options, extension names, or file paths to the `make`
target scripts. Wrap multiple arguments in quotes, else `make` will treat them
as separate arguments.

```sh
make install ARGS=--list
make install ARGS="command-gate tool-gate"
make test ARGS=--watch
make format ARGS="README.md SECURITY.md"
```

There are no `build` or `version` targets. Pi runs the TypeScript source
directly, and the extensions have no versioned releases.
