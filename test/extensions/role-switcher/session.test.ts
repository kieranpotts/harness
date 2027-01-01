/**
 * Run the extension in a real Pi session, with no model requests. The other
 * tests imitate Pi's extension runner, so check that the real one agrees.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createAgentSession,
  DefaultResourceLoader,
  SessionManager,
  SettingsManager,
  type ExtensionAPI,
} from '@earendil-works/pi-coding-agent'
import roleSwitcher from '../../../src/extensions/role-switcher/index.ts'
import { buildSystemPromptSections } from './pi-prompt.ts'

describe('role-switcher in a Pi session', () => {
  it('applies the role, and keeps the rest of the prompt', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'role-session-'))
    const originalHome = process.env.HOME
    process.env.HOME = dir
    const cwd = join(dir, 'project')
    await mkdir(join(cwd, '.pi', 'roles'), { recursive: true })
    await writeFile(join(cwd, '.pi', 'roles', 'reviewer.md'), 'You are a reviewer.')

    const settingsManager = SettingsManager.inMemory({})
    const resourceLoader = new DefaultResourceLoader({
      cwd,
      agentDir: join(dir, 'agent'),
      settingsManager,
      extensionFactories: [
        roleSwitcher,
        /* Load after the role switcher, as Pi's built-in extensions do. */
        (pi: ExtensionAPI) => {
          pi.on('before_agent_start', (event) => { event.systemPromptOptions.sections.later = 'LATER' })
        },
      ],
    })
    await resourceLoader.reload()
    const { session } = await createAgentSession({
      cwd,
      agentDir: join(dir, 'agent'),
      settingsManager,
      resourceLoader,
      sessionManager: SessionManager.inMemory(cwd),
    })

    try {
      await session.bindExtensions({})
      const turn = async (): Promise<Record<string, string>> => {
        const options = session.extensionRunner.createCommandContext().getSystemPromptOptions()
        const result = await session.extensionRunner.emitBeforeAgentStart({ messageType: 'user', prompt: 'hi' }, options)
        return buildSystemPromptSections(result.systemPromptOptions)
      }

      const before = await turn()
      await session.prompt('/role reviewer')
      const { docs, ...kept } = before
      assert.ok(docs)
      assert.deepEqual(await turn(), { ...kept, preamble: 'You are a reviewer.' })

      await session.prompt('/role none')
      assert.deepEqual(await turn(), before)
    } finally {
      session.dispose()
      if (originalHome === undefined) delete process.env.HOME
      else process.env.HOME = originalHome
      await rm(dir, { recursive: true, force: true })
    }
  })
})
