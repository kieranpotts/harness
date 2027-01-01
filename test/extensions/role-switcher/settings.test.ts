/**
 * Check the order and validation of settings with a stub. The real setters can
 * change the running agent.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { applyRoleSettings } from '../../../src/extensions/role-switcher/settings.ts'
import type { RoleSettings } from '../../../src/extensions/role-switcher/frontmatter.ts'

/** Calls recorded by the stub, in order. */
interface Recorded {
  calls: string[]
  thinking?: string
  model?: string
}

/** Stub the Pi methods used to apply settings. */
function host (options: {
  modelFound?: boolean
  modelApplied?: boolean
  throwOn?: string
} = {}): { pi: never, ctx: never, recorded: Recorded } {
  const recorded: Recorded = { calls: [] }

  const pi = {
    setModel: async (model: { id: string }) => {
      if (options.throwOn === 'setModel') throw new Error('model rejected')
      recorded.calls.push('setModel')
      recorded.model = model.id
      return options.modelApplied ?? true
    },
    setThinkingLevel: (level: string) => {
      if (options.throwOn === 'setThinkingLevel') throw new Error('thinking rejected')
      recorded.calls.push('setThinkingLevel')
      recorded.thinking = level
    },
  }

  const ctx = {
    modelRegistry: {
      find: (provider: string, id: string) => {
        if (options.throwOn === 'find') throw new Error('lookup failed')
        return (options.modelFound ?? true) ? { id, provider } : undefined
      },
    },
  }

  return { pi: pi as never, ctx: ctx as never, recorded }
}

/** Apply settings and return the recorded calls and warnings. */
async function apply (settings: RoleSettings, options: Parameters<typeof host>[0] = {}) {
  const { pi, ctx, recorded } = host(options)
  const problems = await applyRoleSettings(settings, pi, ctx)
  return { problems, recorded }
}

describe('applyRoleSettings', () => {
  it('does nothing, and reports nothing, for a role that declares nothing', async () => {
    const { problems, recorded } = await apply({})
    assert.deepEqual(recorded.calls, [])
    assert.deepEqual(problems, [])
  })
})

describe('applying a model', () => {
  it('resolves the model and switches to it', async () => {
    const { problems, recorded } = await apply({ provider: 'anthropic', model: 'claude-sonnet-5' })
    assert.equal(recorded.model, 'claude-sonnet-5')
    assert.deepEqual(problems, [])
  })

  it('reports a model the registry does not have, and leaves the model alone', async () => {
    const { problems, recorded } = await apply(
      { provider: 'anthropic', model: 'nope' },
      { modelFound: false }
    )
    assert.equal(recorded.calls.includes('setModel'), false)
    assert.match(problems[0]!, /not in the registry/)
  })

  /* Pi returns `false` when the provider lacks credentials. */
  it('reports a provider with no API key', async () => {
    const { problems } = await apply(
      { provider: 'anthropic', model: 'claude-sonnet-5' },
      { modelApplied: false }
    )
    assert.match(problems[0]!, /no API key for anthropic/)
  })

  it('reports rather than propagates a failure to switch', async () => {
    const { problems } = await apply(
      { provider: 'anthropic', model: 'm' },
      { throwOn: 'setModel' }
    )
    assert.match(problems[0]!, /could not switch/)
  })

  it('reports rather than propagates a failing registry lookup', async () => {
    const { problems } = await apply({ provider: 'a', model: 'm' }, { throwOn: 'find' })
    assert.match(problems[0]!, /could not look up/)
  })
})

describe('applying a thinking level', () => {
  it('sets the level', async () => {
    const { recorded, problems } = await apply({ thinking: 'high' })
    assert.equal(recorded.thinking, 'high')
    assert.deepEqual(problems, [])
  })

  it('reports rather than propagates a failure', async () => {
    const { problems } = await apply({ thinking: 'high' }, { throwOn: 'setThinkingLevel' })
    assert.match(problems[0]!, /could not set thinking level/)
  })
})

describe('ordering', () => {
  /*
   * Switching models can reset the thinking level. Apply the requested level
   * last.
   */
  it('sets the model before the thinking level', async () => {
    const { recorded } = await apply({ provider: 'a', model: 'm', thinking: 'max' })
    assert.deepEqual(recorded.calls, ['setModel', 'setThinkingLevel'])
  })

  it('still applies the thinking level when the model could not be resolved', async () => {
    const { recorded } = await apply(
      { provider: 'a', model: 'm', thinking: 'low' },
      { modelFound: false }
    )
    assert.equal(recorded.thinking, 'low')
  })
})
