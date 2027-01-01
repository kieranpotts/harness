# Replace the third-party web tools with a minimal local extension

- **Authors** — Kieran Potts [@kieranpotts]
- **Created** — 2027-01-01
- **Decision date** — 2027-01-01
- **PR** — N/A

## Status

ACCEPTED

## Context

Pi settings load the third-party package `@ollama/pi-web-search`, which
registers `web_search` and `web_fetch` tools backed by the local Ollama
server's experimental web API.

See <https://www.npmjs.com/package/@ollama/pi-web-search>.

To reduce the risk of a compromised package running code in a Pi session,
all third-party Pi packages will be replaced with custom extensions that
are maintained in this repository.

Besides better security, this also gives more flexibility to customize Pi
exactly as desired. For example, the `@ollama/pi-web-search` extension
does not honour the `OLLAMA_HOST` environment variable to customize the
location of the Ollama server; and it doesn't truncate fetched web pages, so
a long page can consume a lot of a local model's context window.

With custom extensions, these behaviors can be easily tweaked as desired.

## Decision

A minimal `web-search` extension will be maintained in this repository,
replacing `@ollama/pi-web-search`. The extension will register `web_search` and
`web_fetch` tools with the same names and result formats as the original
package, so models need no re-training.

Both tools will call the local Ollama server's `/api/experimental/web_search`
and `/api/experimental/web_fetch` endpoints.

The server address defaults to `http://localhost:11434`, with Ollama's
standard `OLLAMA_HOST` environment variable being reused for override.

The extension will be simple. It will keep no state and add no retries, caching,
or truncation.

## Consequences

No third-party code runs at session startup, and the tools' behavior is
versioned and reviewed here. Fixes and adjustments land in this repository
rather than in an upstream package.

The tools still depend on Ollama's experimental API, which may change or
disappear.

The lack of truncation is unchanged, but now documented as a limit of the
extension.

The extension must now be installed with `make install` in every environment
that runs Pi. The previous package was installed automatically via
Pi's `packages` configuration.

## Alternatives

**Serve web tools over MCP.** An MCP web server would keep tool code out of
the Pi process, but adds a server to run and still needs the local Ollama
sign-in for search.

**Drop web tools entirely.** Removes the dependency, but the tools are too
useful at the keyboard to give up.

## Related decisions

- [ADR 0001: Install each extension as a self-contained directory](../0001/README.md)
