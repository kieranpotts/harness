/**
 * Exercise the Ollama helpers with a stubbed global `fetch`, so no request
 * leaves the process.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  callWebFetch,
  callWebSearch,
  formatPage,
  formatSearchResults,
} from '../../../src/extensions/web-search/ollama.ts'

/** A response, as `fetch` would return it. */
function jsonResponse (status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response
}

/** One recorded request. */
interface Recorded {
  url: string
  body: unknown
  signal: AbortSignal | null | undefined
}

/** Record each request, and reply with the given response. */
function recordingFetch (reply: Response): { recorded: Recorded[], fetchStub: typeof fetch } {
  const recorded: Recorded[] = []
  const fetchStub: typeof fetch = async (url, init) => {
    recorded.push({
      url: url.toString(),
      body: init?.body !== undefined ? JSON.parse(String(init.body)) : undefined,
      signal: init?.signal,
    })
    return reply
  }
  return { recorded, fetchStub }
}

/** Replace global `fetch` for the duration of one async run. */
async function withFetch<T> (stub: typeof fetch, run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch
  globalThis.fetch = stub
  try {
    return await run()
  } finally {
    globalThis.fetch = original
  }
}

describe('formatSearchResults', () => {
  it('reports an empty result set', () => {
    assert.equal(formatSearchResults([]), 'No results found.')
  })

  it('numbers each result with its URL and content', () => {
    const text = formatSearchResults([
      { title: 'First', url: 'https://a.test/1', content: 'About the first.' },
      { title: 'Second', url: 'https://a.test/2', content: 'About the second.' },
    ])

    assert.equal(text,
      '1. First\n' +
      '   URL: https://a.test/1\n' +
      '   About the first.\n\n' +
      '2. Second\n' +
      '   URL: https://a.test/2\n' +
      '   About the second.')
  })
})

describe('formatPage', () => {
  it('renders the title, content, and links', () => {
    const text = formatPage({
      title: 'A page',
      content: 'Body text.',
      links: ['https://a.test/1', 'https://a.test/2'],
    })

    assert.equal(text,
      'Title: A page\n\nContent:\nBody text.\n\n' +
      'Links found: 2\n  - https://a.test/1\n  - https://a.test/2')
  })

  it('caps the links at ten and counts them all', () => {
    const links = Array.from({ length: 12 }, (_, i) => `https://a.test/${i}`)
    const text = formatPage({ title: 'A page', content: 'Body.', links })

    assert.match(text, /Links found: 12/)
    assert.equal(
      text.includes('https://a.test/10'),
      false,
      'an eleventh link must not be listed'
    )
  })

  it('renders a page with no links', () => {
    assert.equal(
      formatPage({ title: 'A page', content: 'Body.' }),
      'Title: A page\n\nContent:\nBody.\n\nLinks found: 0'
    )
  })
})

describe('callWebSearch', () => {
  it('posts the query and result count, and returns the results', async () => {
    const { recorded, fetchStub } = recordingFetch(jsonResponse(200, {
      results: [{ title: 'First', url: 'https://a.test/1', content: 'About.' }],
    }))

    const results = await withFetch(fetchStub, () =>
      callWebSearch('http://ollama.test:1', 'a query', 7, undefined))

    assert.deepEqual(recorded, [{
      url: 'http://ollama.test:1/api/experimental/web_search',
      body: { query: 'a query', max_results: 7 },
      signal: undefined,
    }])
    assert.deepEqual(results, [
      { title: 'First', url: 'https://a.test/1', content: 'About.' },
    ])
  })

  it('returns no results when the server sends none', async () => {
    const { fetchStub } = recordingFetch(jsonResponse(200, {}))

    const results = await withFetch(fetchStub, () =>
      callWebSearch('http://ollama.test:1', 'a query', 5, undefined))

    assert.deepEqual(results, [])
  })

  it('reports an expired sign-in', async () => {
    const { fetchStub } = recordingFetch(jsonResponse(401, { error: 'auth' }))

    await assert.rejects(
      withFetch(fetchStub, () =>
        callWebSearch('http://ollama.test:1', 'a query', 5, undefined)),
      /unauthorized — run `ollama signin`/
    )
  })

  it('reports another error status with the server response', async () => {
    const { fetchStub } = recordingFetch(jsonResponse(503, { error: 'busy' }))

    await assert.rejects(
      withFetch(fetchStub, () =>
        callWebSearch('http://ollama.test:1', 'a query', 5, undefined)),
      /status 503: .*busy/
    )
  })

  it('reports a refused connection by naming the host', async () => {
    const fetchStub: typeof fetch = async () => {
      throw new Error('fetch failed: ECONNREFUSED 127.0.0.1:1')
    }

    await assert.rejects(
      withFetch(fetchStub, () =>
        callWebSearch('http://ollama.test:1', 'a query', 5, undefined)),
      /could not connect to Ollama at http:\/\/ollama\.test:1/
    )
  })
})

describe('callWebFetch', () => {
  it('posts the URL and returns the page', async () => {
    const page = { title: 'A page', content: 'Body.', links: [] }
    const { recorded, fetchStub } = recordingFetch(jsonResponse(200, page))

    const fetched = await withFetch(fetchStub, () =>
      callWebFetch('http://ollama.test:1', 'https://a.test/1', undefined))

    assert.deepEqual(recorded, [{
      url: 'http://ollama.test:1/api/experimental/web_fetch',
      body: { url: 'https://a.test/1' },
      signal: undefined,
    }])
    assert.deepEqual(fetched, page)
  })

  it('passes the abort signal through to fetch', async () => {
    const controller = new AbortController()
    const { recorded, fetchStub } = recordingFetch(jsonResponse(200, {
      title: 'A page', content: 'Body.',
    }))

    await withFetch(fetchStub, async () => {
      await callWebFetch('http://ollama.test:1', 'https://a.test/1', controller.signal)
    })

    assert.equal(recorded[0]?.signal, controller.signal)
  })
})
