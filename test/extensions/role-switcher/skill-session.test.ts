/**
 * Load skills in a real Pi session, with a scripted model. Each test checks
 * what the model receives: its identity, model ID, and thinking level.
 *
 * These depend on the order in which Pi runs its hooks, so they fail if an
 * upgrade changes it. See ADR 0012.
 */

import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createAgentSession,
  DefaultResourceLoader,
  SessionManager,
  SettingsManager,
  type AgentSession,
  type ExtensionAPI,
} from '@earendil-works/pi-coding-agent'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '../../../node_modules/@earendil-works/pi-ai/dist/providers/faux.js'
import { getCurrentSystemPrompt } from '../../../node_modules/@earendil-works/pi-ai/dist/index.js'
import roleSwitcher from '../../../src/extensions/role-switcher/index.ts'

/** What one request told the model. */
interface Request { identity: string, docs: boolean, model: string, thinking: string }

/** A scripted reply, with something to do before it is sent. */
interface Reply { read?: string[], before?: () => Promise<void> }

const DEFAULT_IDENTITY = 'You are a coding assistant'

let dir: string
let originalHome: string | undefined
let session: AgentSession
let requests: Request[]
let script: (replies: Reply[]) => void

/** Write a skill to the project, and return its path. */
async function skill (name: string, role?: string): Promise<string> {
  const path = join(dir, 'project', '.pi', 'skills', name, 'SKILL.md')
  await mkdir(join(path, '..'), { recursive: true })
  const line = role === undefined ? '' : `metadata:\n  role: ${role}\n`
  await writeFile(path, `---\nname: ${name}\ndescription: Do ${name}.\n${line}---\n\nBody of ${name}.\n`)
  return path
}

/** Write a role to the project. */
async function role (name: string, model: string): Promise<void> {
  await mkdir(join(dir, 'project', '.pi', 'roles'), { recursive: true })
  await writeFile(
    join(dir, 'project', '.pi', 'roles', `${name}.md`),
    `---\nprovider: faux\nmodel: ${model}\nthinking: high\n---\nYou are the ${name}.`
  )
}

/** Start a session, after the skills and roles are in place. */
async function start (): Promise<void> {
  const cwd = join(dir, 'project')
  const models = ['base', 'strong'].map((id) => ({ id, reasoning: true }))
  const faux = fauxProvider({ provider: 'faux', models })
  const settingsManager = SettingsManager.inMemory({})
  const resourceLoader = new DefaultResourceLoader({
    cwd,
    agentDir: join(dir, 'agent'),
    settingsManager,
    extensionFactories: [roleSwitcher, (pi: ExtensionAPI) => { pi.registerProvider(faux.provider) }],
  })
  await resourceLoader.reload()
  const created = await createAgentSession({
    cwd,
    agentDir: join(dir, 'agent'),
    settingsManager,
    resourceLoader,
    sessionManager: SessionManager.inMemory(cwd),
    model: faux.getModel(),
    thinkingLevel: 'low',
  })
  session = created.session
  await session.bindExtensions({})

  requests = []
  script = (replies) => {
    faux.setResponses(replies.map(({ read, before }) => async (context, options, _state, model) => {
      const prompt = getCurrentSystemPrompt(context.messages) ?? ''
      requests.push({
        identity: prompt.split('\n')[0]!,
        docs: prompt.includes('<docs>'),
        model: model.id,
        thinking: options?.reasoning ?? 'off',
      })
      await before?.()
      return read === undefined
        ? fauxAssistantMessage('Done.')
        : fauxAssistantMessage(read.map((path) => fauxToolCall('read', { path })), { stopReason: 'toolUse' })
    }))
  }
}

/** Check one request. */
function assertRequest (index: number, identity: string, model: string, thinking: string): void {
  const request = requests[index]
  assert.ok(request, `there was no request ${index}`)
  assert.ok(request.identity.startsWith(identity), `request ${index} began: ${request.identity}`)
  assert.deepEqual([request.model, request.thinking], [model, thinking])
  assert.equal(request.docs, identity === DEFAULT_IDENTITY, 'only the default prompt should cite Pi\'s docs')
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'role-skill-session-'))
  await mkdir(join(dir, 'project'))
  originalHome = process.env.HOME
  process.env.HOME = dir
})

afterEach(async () => {
  session.dispose()
  if (originalHome === undefined) delete process.env.HOME
  else process.env.HOME = originalHome
  await rm(dir, { recursive: true, force: true })
})

describe('skills that suggest a role, in a Pi session', () => {
  it('switches before the first request for a /skill:name command', async () => {
    await role('reviewer', 'strong')
    await skill('audit', 'reviewer')
    await start()
    script([{}])

    await session.prompt('/skill:audit this repo')

    assertRequest(0, 'You are the reviewer.', 'strong', 'high')
  })

  it('switches from the next request when the model loads the skill, and stays switched', async () => {
    await role('reviewer', 'strong')
    const path = await skill('audit', 'reviewer')
    await start()
    script([{ read: [path] }, { read: [path] }, {}, {}])

    await session.prompt('audit this repo')
    assertRequest(0, DEFAULT_IDENTITY, 'base', 'low')
    assertRequest(1, 'You are the reviewer.', 'strong', 'high')
    assertRequest(2, 'You are the reviewer.', 'strong', 'high')

    await session.prompt('thanks')
    assertRequest(3, 'You are the reviewer.', 'strong', 'high')
  })

  it('replaces a role that was already active', async () => {
    await role('reviewer', 'strong')
    await role('planner', 'base')
    await skill('audit', 'reviewer')
    const path = await skill('plan', 'planner')
    await start()
    script([{ read: [path] }, {}])

    await session.prompt('/skill:audit this repo')

    assertRequest(0, 'You are the reviewer.', 'strong', 'high')
    assertRequest(1, 'You are the planner.', 'base', 'high')
  })

  it('switches when a queued /skill:name command is delivered', async () => {
    await role('reviewer', 'strong')
    await skill('audit', 'reviewer')
    await start()
    script([
      { before: async () => { await session.prompt('/skill:audit', { streamingBehavior: 'followUp' }) } },
      {},
    ])

    await session.prompt('hello')

    assertRequest(0, DEFAULT_IDENTITY, 'base', 'low')
    assertRequest(1, 'You are the reviewer.', 'strong', 'high')
  })

  it('changes nothing for a skill that suggests no role', async () => {
    await role('reviewer', 'strong')
    const path = await skill('commit')
    await start()
    script([{ read: [path] }, {}])

    await session.prompt('/skill:commit')

    assertRequest(0, DEFAULT_IDENTITY, 'base', 'low')
    assertRequest(1, DEFAULT_IDENTITY, 'base', 'low')
  })

  it('applies the prompt and thinking level even if the model is unavailable', async () => {
    await role('reviewer', 'missing')
    await skill('audit', 'reviewer')
    await start()
    script([{}])

    await session.prompt('/skill:audit')

    assertRequest(0, 'You are the reviewer.', 'base', 'high')
  })
})
