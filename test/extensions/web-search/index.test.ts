/**
 * Load the extension against a stub of `pi.registerTool`, and exercise the
 * registered tools with a stubbed global `fetch`, so no request leaves the
 * process.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'

/** The parts of a registered tool that the tests look at. */
interface RegisteredTool {
  name: string
  execute: (
    toolCallId: string,
    params: Record<string, unknown>,
    signal: AbortSignal | undefined
  ) => Promise<{ content: Array<{ type: string, text: string }>, details: unknown }>
}

/** A response, as `fetch` would return it. */
function jsonResponse (status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response
}

/** A recorded request. */
interface Recorded {
  url: string
  body: unknown
}

/**
 * Load the extension, and return the tools it registers.
 *
 * The factory re-reads `OLLAMA_HOST` on every call, so each test can set
 * the variable first.
 */
async function loadExtension (): Promise<RegisteredTool[]> {
  const tools: RegisteredTool[] = []
  const module = await import('../../../src/extensions/web-search/index.ts')
  const register = module.default as (pi: Pick<ExtensionAPI, 'registerTool'>) => void
  register({
    registerTool: (tool) => {
      tools.push(tool as unknown as RegisteredTool)
    },
  })
  return tools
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

/** Record each request, and reply with the given response. */
function recordingFetch (reply: Response): { recorded: Recorded[], fetchStub: typeof fetch } {
  const recorded: Recorded[] = []
  const fetchStub: typeof fetch = async (url, init) => {
    recorded.push({
      url: url.toString(),
      body: init?.body !== undefined ? JSON.parse(String(init.body)) : undefined,
    })
    return reply
  }
  return { recorded, fetchStub }
}

/** The host variable that `index.ts` reads. */
const HOST_ENV = 'OLLAMA_HOST'

describe('web-search wiring', () => {
  it('registers exactly web_search and web_fetch', async () => {
    const tools = await loadExtension()
    assert.deepEqual(tools.map((tool) => tool.name), ['web_search', 'web_fetch'])
  })

  it('searches through the default host and formats the results', async () => {
    delete process.env[HOST_ENV]
    const tools = await loadExtension()
    const search = tools.find((tool) => tool.name === 'web_search')
    if (search === undefined) throw new Error('web_search was not registered')

    const { recorded, fetchStub } = recordingFetch(jsonResponse(200, {
      results: [{ title: 'First', url: 'https://a.test/1', content: 'About.' }],
    }))

    const result = await withFetch(fetchStub, () =>
      search.execute('tc_1', { query: 'a query' }, undefined))

    assert.deepEqual(recorded, [{
      url: 'http://localhost:11434/api/experimental/web_search',
      body: { query: 'a query', max_results: 5 },
    }])
    assert.deepEqual(result.content, [{
      type: 'text',
      text: '1. First\n   URL: https://a.test/1\n   About.',
    }])
    assert.deepEqual(result.details, {
      results: [{ title: 'First', url: 'https://a.test/1', content: 'About.' }],
    })
  })

  it("passes the model's max_results through", async () => {
    const tools = await loadExtension()
    const search = tools.find((tool) => tool.name === 'web_search')
    if (search === undefined) throw new Error('web_search was not registered')

    const { recorded, fetchStub } = recordingFetch(jsonResponse(200, { results: [] }))

    await withFetch(fetchStub, async () => {
      await search.execute('tc_2', { query: 'a query', max_results: 9 }, undefined)
    })

    assert.deepEqual(recorded[0]?.body, { query: 'a query', max_results: 9 })
  })

  it('fetches a page and formats it', async () => {
    const tools = await loadExtension()
    const fetchTool = tools.find((tool) => tool.name === 'web_fetch')
    if (fetchTool === undefined) throw new Error('web_fetch was not registered')

    const { recorded, fetchStub } = recordingFetch(jsonResponse(200, {
      title: 'A page', content: 'Body.', links: [],
    }))

    const result = await withFetch(fetchStub, () =>
      fetchTool.execute('tc_3', { url: 'https://a.test/1' }, undefined))

    assert.deepEqual(recorded[0]?.body, { url: 'https://a.test/1' })
    assert.deepEqual(result.content, [{
      type: 'text',
      text: 'Title: A page\n\nContent:\nBody.\n\nLinks found: 0',
    }])
    assert.deepEqual(result.details, { title: 'A page', content: 'Body.', links: [] })
  })

  it('honors OLLAMA_HOST', async () => {
    process.env[HOST_ENV] = 'http://ollama.example:1234'
    try {
      const tools = await loadExtension()
      const fetchTool = tools.find((tool) => tool.name === 'web_fetch')
      if (fetchTool === undefined) throw new Error('web_fetch was not registered')

      const { recorded, fetchStub } = recordingFetch(jsonResponse(200, {
        title: 'A page', content: 'Body.',
      }))

      await withFetch(fetchStub, async () => {
        await fetchTool.execute('tc_4', { url: 'https://a.test/1' }, undefined)
      })

      assert.equal(
        recorded[0]?.url,
        'http://ollama.example:1234/api/experimental/web_fetch'
      )
    } finally {
      delete process.env[HOST_ENV]
    }
  })

  it('treats a blank OLLAMA_HOST as unset', async () => {
    process.env[HOST_ENV] = '   '
    try {
      const tools = await loadExtension()
      const search = tools.find((tool) => tool.name === 'web_search')
      if (search === undefined) throw new Error('web_search was not registered')

      const { recorded, fetchStub } = recordingFetch(jsonResponse(200, { results: [] }))

      await withFetch(fetchStub, async () => {
        await search.execute('tc_5', { query: 'a query' }, undefined)
      })

      assert.equal(
        recorded[0]?.url,
        'http://localhost:11434/api/experimental/web_search'
      )
    } finally {
      delete process.env[HOST_ENV]
    }
  })
})
