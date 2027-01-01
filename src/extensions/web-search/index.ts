/**
 * Searches the web and fetches pages through the local Ollama server.
 *
 * Registers `web_search` and `web_fetch` tools that call the experimental
 * web endpoints of the Ollama server on your machine, so Ollama must be
 * running. Searches need you signed in with `ollama signin`.
 */

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { Type } from 'typebox'
import {
  callWebFetch,
  callWebSearch,
  formatPage,
  formatSearchResults,
} from './ollama.ts'

/**
 * Base URL of the Ollama server. Blank uses the default.
 */
const HOST_ENV = 'OLLAMA_HOST'
/** Address used when `OLLAMA_HOST` is unset or blank. */
const DEFAULT_HOST = 'http://localhost:11434'
/** Search results to return when the model doesn't ask for more. */
const DEFAULT_MAX_RESULTS = 5

export default function (pi: ExtensionAPI): void {
  const envHost = process.env[HOST_ENV]
  const host = envHost !== undefined && envHost.trim() !== ''
    ? envHost.trim()
    : DEFAULT_HOST

  pi.registerTool({
    name: 'web_search',
    label: 'Web Search',
    description:
      'Search the web for real-time information using the local Ollama ' +
      "server's web search API. Requires Ollama running locally with web " +
      'search enabled.',
    parameters: Type.Object({
      query: Type.String({ description: 'The search query to execute' }),
      max_results: Type.Optional(Type.Number({
        description: 'Maximum number of results to return (default 5)',
        default: DEFAULT_MAX_RESULTS,
      })),
    }),
    async execute (_toolCallId, params, signal) {
      const results = await callWebSearch(
        host,
        params.query,
        params.max_results ?? DEFAULT_MAX_RESULTS,
        signal
      )

      return {
        content: [{ type: 'text', text: formatSearchResults(results) }],
        details: { results },
      }
    },
  })

  pi.registerTool({
    name: 'web_fetch',
    label: 'Web Fetch',
    description:
      'Fetch a web page and extract its text content using the local ' +
      "Ollama server's web fetch API. Requires Ollama running locally with " +
      'web fetch enabled.',
    parameters: Type.Object({
      url: Type.String({ description: 'URL to fetch and extract content from' }),
    }),
    async execute (_toolCallId, params, signal) {
      const page = await callWebFetch(host, params.url, signal)

      return {
        content: [{ type: 'text', text: formatPage(page) }],
        details: page,
      }
    },
  })
}
