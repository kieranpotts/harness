# `web-search`

Searches the web and fetches pages through the experimental web endpoints of
the Ollama server on your machine. Replaces Ollama's own
`@ollama/pi-web-search` package with a minimal implementation.

## Installing

From the repository root, run the following command.

```sh
make install ARGS=web-search

# Or
./run/install web-search
```

Use `/reload` in an existing Pi session. The tools are available to models
from any provider, not only Ollama's.

## What it does

The extension registers two tools for the model to call.

- **`web_search`** searches the web. It returns five results by default. The
  model can ask for more with its `max_results` parameter.

- **`web_fetch`** fetches a web page and extracts its text content, with its
  title and up to ten links.

Both tools call the local Ollama server's experimental web API, so Ollama MUST
be running. If a tool call fails with an "unauthorized" error, run
`ollama signin`.

## Settings

`OLLAMA_HOST` sets the base URL of the Ollama server, overriding the default
`http://localhost:11434`. Export it before starting Pi. A blank value uses the
default.

## Limits

- **No truncation.** `web_fetch` returns the whole page, so a long page can
  use up much of a locally-served model's 32k context window.

- **Local server only.** Both tools need the local Ollama server running, and
  searches need you signed in. There's no retry, cache, or rate limiting.

- **Experimental API.** The tools depend on Ollama's `/api/experimental/`
  endpoints, which may change or disappear in a future release.
