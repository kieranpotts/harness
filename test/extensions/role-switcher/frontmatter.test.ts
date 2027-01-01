/**
 * Check that a role remains usable after a YAML error and that delimited
 * settings stay out of the prompt.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseRole } from '../../../src/extensions/role-switcher/frontmatter.ts'

describe('parseRole without front-matter', () => {
  it('treats the whole file as the prompt', () => {
    const { settings, body, problems } = parseRole('You are a reviewer.')
    assert.deepEqual(settings, {})
    assert.equal(body, 'You are a reviewer.')
    assert.deepEqual(problems, [])
  })

  /* Roles without front-matter must retain their original text. */
  it('preserves a multi-line body', () => {
    const text = 'You are a reviewer.\n\nWhat you review for:\n- Correctness\n'
    assert.equal(parseRole(text).body, text)
  })
})

describe('parseRole with front-matter', () => {
  const text = [
    '---',
    'provider: anthropic',
    'model: claude-sonnet-5',
    'thinking: high',
    'tools: [read, grep]',
    '---',
    'You are a reviewer.',
  ].join('\n')

  it('reads every supported key', () => {
    const { settings } = parseRole(text)
    assert.deepEqual(settings, {
      provider: 'anthropic',
      model: 'claude-sonnet-5',
      thinking: 'high',
      tools: ['read', 'grep'],
    })
  })

  /* Settings must stay out of the prompt. */
  it('keeps the block out of the prompt', () => {
    const { body } = parseRole(text)
    assert.equal(body, 'You are a reviewer.')
    assert.equal(body.includes('provider'), false)
    assert.equal(body.includes('---'), false)
  })

  it('reports no problems for a well-formed block', () => {
    assert.deepEqual(parseRole(text).problems, [])
  })

  it('accepts block-style YAML lists too', () => {
    const block = '---\ntools:\n  - read\n  - grep\n---\nBody.'
    assert.deepEqual(parseRole(block).settings.tools, ['read', 'grep'])
  })

  it('ignores keys it does not know', () => {
    const { settings, problems } = parseRole('---\nnotes: whatever\ncolour: blue\n---\nBody.')
    assert.deepEqual(settings, {})
    assert.deepEqual(problems, [], 'unknown keys are how a file carries notes')
  })
})

describe('parseRole validation', () => {
  /* The registry needs both a provider and a model ID. */
  it('rejects a model without a provider, and says so', () => {
    const { settings, problems } = parseRole('---\nmodel: claude-sonnet-5\n---\nBody.')
    assert.equal('model' in settings, false)
    assert.equal(problems.length, 1)
    assert.match(problems[0]!, /provider/)
  })

  it('rejects a provider without a model, and says so', () => {
    const { settings, problems } = parseRole('---\nprovider: anthropic\n---\nBody.')
    assert.equal('provider' in settings, false)
    assert.match(problems[0]!, /model/)
  })

  it('rejects a thinking level Pi does not have', () => {
    const { settings, problems } = parseRole('---\nthinking: ludicrous\n---\nBody.')
    assert.equal('thinking' in settings, false)
    assert.match(problems[0]!, /thinking/)
  })

  it('accepts every level Pi does have', () => {
    for (const level of ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']) {
      assert.equal(parseRole(`---\nthinking: ${level}\n---\nB.`).settings.thinking, level)
    }
  })

  it('rejects a tools value that is not a list of names', () => {
    for (const value of ['read', '{ a: b }', '[1, 2]']) {
      const { settings, problems } = parseRole(`---\ntools: ${value}\n---\nBody.`)
      assert.equal('tools' in settings, false, `tools: ${value}`)
      assert.match(problems[0]!, /tools/)
    }
  })

  /* An empty list explicitly disables all tools. */
  it('keeps an explicitly empty tools list as empty', () => {
    const { settings, problems } = parseRole('---\ntools: []\n---\nBody.')
    assert.deepEqual(settings.tools, [])
    assert.deepEqual(problems, [])
  })

  it('trims surrounding whitespace from values', () => {
    const { settings } = parseRole('---\nprovider: "  anthropic  "\nmodel: "  m  "\n---\nB.')
    assert.equal(settings.provider, 'anthropic')
    assert.equal(settings.model, 'm')
  })
})

describe('parseRole on malformed input', () => {
  /* Discard the malformed block and preserve the prompt body. */
  it('drops unparseable YAML, strips the block, and keeps the body', () => {
    const text = '---\nthis: [is: not: valid\n---\nYou are a reviewer.'
    const { settings, body, problems } = parseRole(text)
    assert.deepEqual(settings, {})
    assert.equal(body, 'You are a reviewer.')
    assert.equal(body.includes('is: not'), false, 'the broken block must not become a prompt')
    assert.equal(problems.length, 1)
    assert.match(problems[0]!, /not valid YAML/)
  })

  /* Without a closing delimiter, the parser cannot identify the body. */
  it('leaves an unterminated block alone rather than discarding everything', () => {
    const { body } = parseRole('---\nprovider: anthropic\nYou are a reviewer.')
    assert.ok(body.includes('You are a reviewer.'))
  })

  it('never throws, whatever it is given', () => {
    for (const text of ['', '---', '---\n---', '---\n\n---\n', 'no front-matter', '---\nnull\n---\nB.']) {
      assert.doesNotThrow(() => parseRole(text), `input: ${JSON.stringify(text)}`)
    }
  })

  it('handles CRLF line endings', () => {
    const { settings, body } = parseRole('---\r\nthinking: low\r\n---\r\nYou are a reviewer.')
    assert.equal(settings.thinking, 'low')
    assert.equal(body, 'You are a reviewer.')
  })
})
