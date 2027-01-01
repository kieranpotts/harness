/**
 * Call the Ollama server's experimental web endpoints, and format the
 * responses for the LLM.
 *
 * The host and the request parameters are passed in as arguments, so the
 * helpers can be tested without touching the environment.
 */

/** One search result, as returned by the Ollama server. */
export interface SearchResult {
  title: string
  url: string
  content: string
}

/** One fetched page, as returned by the Ollama server. */
export interface PageResult {
  title: string
  content: string
  links?: string[]
}

/**
 * Post a JSON request and return the parsed response body.
 *
 * Report a refused connection and an expired sign-in with messages that tell
 * the user what to do about it.
 */
async function post (
  host: string,
  path: string,
  body: unknown,
  signal: AbortSignal | undefined
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(host + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (err) {
    // fetch reports a refused connection as "ECONNREFUSED" in the message.
    if (err instanceof Error && err.message.includes('ECONNREFUSED')) {
      throw new Error(`could not connect to Ollama at ${host} — check that it is running`)
    }
    throw err
  }

  if (response.status === 401) {
    throw new Error('unauthorized — run `ollama signin` to authenticate')
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(
      `Ollama responded with status ${response.status}` +
        (text === '' ? '' : `: ${text}`)
    )
  }

  return await response.json()
}

/** Search the web through the Ollama server. */
export async function callWebSearch (
  host: string,
  query: string,
  maxResults: number,
  signal: AbortSignal | undefined
): Promise<SearchResult[]> {
  const data = await post(
    host,
    '/api/experimental/web_search',
    { query, max_results: maxResults },
    signal
  ) as { results?: unknown }

  return Array.isArray(data.results) ? data.results as SearchResult[] : []
}

/** Fetch a page through the Ollama server. */
export async function callWebFetch (
  host: string,
  url: string,
  signal: AbortSignal | undefined
): Promise<PageResult> {
  return await post(
    host,
    '/api/experimental/web_fetch',
    { url },
    signal
  ) as PageResult
}

/** Render search results as a numbered list for the LLM. */
export function formatSearchResults (results: SearchResult[]): string {
  if (results.length === 0) return 'No results found.'

  return results
    .map((result, index) =>
      `${index + 1}. ${result.title}\n   URL: ${result.url}\n   ${result.content}`
    )
    .join('\n\n')
}

/** Render a fetched page for the LLM, capping the links at ten. */
export function formatPage (page: PageResult): string {
  const links = page.links ?? []
  return [
    `Title: ${page.title}`,
    '',
    'Content:',
    page.content,
    '',
    `Links found: ${links.length}`,
    ...links.slice(0, 10).map((link) => `  - ${link}`),
  ].join('\n')
}
