/**
 * Exercise the `/role` command, prompt changes, and session restoration.
 *
 * Redirect `HOME` for each test so `os.homedir()` on POSIX points to the
 * fixture and discovery never depends on the developer's roles.
 */

import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildSystemPrompt, promptEvent } from './pi-prompt.ts'

type Handler = (event: never, ctx: never) => Promise<unknown>

interface CommandOptions {
  description?: string
  getArgumentCompletions?: (prefix: string) => Promise<Array<{ value: string, label: string }> | null>
  handler: (args: string, ctx: never) => Promise<void>
}

/** Settings applied by the extension, in order. */
interface Applied {
  calls: string[]
  thinking?: string
  model?: string
}

/** What the stub harness captured when the extension registered itself. */
interface Harness {
  hooks: Map<string, Handler>
  command: CommandOptions
  entries: Array<{ customType: string, data: unknown }>
  applied: Applied
}

let dir: string
let home: string
let cwd: string
let originalHome: string | undefined

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'role-switcher-index-'))
  home = join(dir, 'home')
  cwd = join(dir, 'project')
  await mkdir(join(home, '.pi', 'roles'), { recursive: true })
  await mkdir(cwd, { recursive: true })

  originalHome = process.env.HOME
  process.env.HOME = home
})

afterEach(async () => {
  if (originalHome === undefined) delete process.env.HOME
  else process.env.HOME = originalHome
  await rm(dir, { recursive: true, force: true })
})

/**
 * Stub the settings methods so tests never change a running agent.
 */
async function load (): Promise<Harness> {
  const hooks = new Map<string, Handler>()
  const entries: Array<{ customType: string, data: unknown }> = []
  const applied: Applied = { calls: [] }
  let command: CommandOptions | undefined

  const module = await import('../../../src/extensions/role-switcher/index.ts')
  const register = module.default as (pi: unknown) => void
  register({
    on: (event: string, handler: Handler) => { hooks.set(event, handler) },
    registerCommand: (_name: string, options: CommandOptions) => { command = options },
    appendEntry: (customType: string, data: unknown) => { entries.push({ customType, data }) },
    getCommands: () => [{ name: 'skill:audit', source: 'skill', sourceInfo: { path: skillPath() } }],
    setModel: async (model: { id: string }) => {
      applied.calls.push('setModel')
      applied.model = model.id
      return true
    },
    setThinkingLevel: (level: string) => {
      applied.calls.push('setThinkingLevel')
      applied.thinking = level
    },
  })

  if (command === undefined) throw new Error('the /role command was not registered')
  return { hooks, command, entries, applied }
}

/** Notifications a context collected, newest last. */
type Notes = Array<{ message: string, type?: string }>

/** Simulate a menu selection or return `undefined` to dismiss the menu. */
function context (options: {
  select?: (title: string, choices: string[]) => Promise<string | undefined>
  sessionEntries?: unknown[]
  hasUI?: boolean
  modelFound?: boolean
} = {}): { ctx: never, notes: Notes, offered: string[][] } {
  const notes: Notes = []
  const offered: string[][] = []
  const ctx = {
    cwd,
    hasUI: options.hasUI ?? true,
    ui: {
      notify: (message: string, type?: string) => { notes.push({ message, type }) },
      select: async (title: string, choices: string[]) => {
        offered.push(choices)
        return options.select === undefined ? undefined : await options.select(title, choices)
      },
    },
    sessionManager: { getEntries: () => options.sessionEntries ?? [] },
    modelRegistry: {
      find: (provider: string, id: string) => (options.modelFound ?? true) ? { id, provider } : undefined,
    },
  }
  return { ctx: ctx as never, notes, offered }
}

/** Pi's own prompt for the working directory that `beforeEach` assigns. */
function defaultPrompt (): string {
  return buildSystemPrompt({ cwd })
}

/** Run the hook as Pi does, and return the prompt that results. */
async function runTurn (hooks: Map<string, Handler>, ctx: never, options: Record<string, unknown> = {}): Promise<string> {
  const event = promptEvent({ cwd, ...options })
  await hooks.get('before_agent_start')!(event as never, ctx)
  return event.systemPrompt
}

/** The path of the one skill that the stub registers. */
function skillPath (): string {
  return join(dir, 'audit', 'SKILL.md')
}

/** Write that skill, and load it as `/skill:audit` does. */
async function loadSkill (hooks: Map<string, Handler>, ctx: never, role: string): Promise<string> {
  await mkdir(join(dir, 'audit'), { recursive: true })
  await writeFile(skillPath(), `---\nname: audit\ndescription: Audit.\nmetadata:\n  role: ${role}\n---\nBody.`)
  const prompt = `<skill name="audit" location="${skillPath()}">\nBody.\n</skill>`
  const event = Object.assign(promptEvent({ cwd }), { messageType: 'user', prompt })
  await hooks.get('before_agent_start')!(event as never, ctx)
  await hooks.get('message_start')!({ message: { role: 'user', content: [{ type: 'text', text: prompt }] } } as never, ctx)
  return event.systemPrompt
}

/** Write a user-level role file. */
async function userRole (name: string, text: string): Promise<void> {
  await writeFile(join(home, '.pi', 'roles', `${name}.md`), text)
}

/** Write a project-level role file. */
async function projectRole (name: string, text: string): Promise<void> {
  await mkdir(join(cwd, '.pi', 'roles'), { recursive: true })
  await writeFile(join(cwd, '.pi', 'roles', `${name}.md`), text)
}

describe('role-switcher wiring', () => {
  it('registers the command and the hooks it needs', async () => {
    const { hooks, command } = await load()
    assert.deepEqual([...hooks.keys()].sort(), [
      'before_agent_start',
      'context_with_system',
      'message_start',
      'session_shutdown',
      'session_start',
      'turn_end',
    ])
    assert.equal(typeof command.handler, 'function')
    assert.ok(command.description)
  })

  // With no role selected, the handler must leave Pi's prompt untouched.
  it('changes nothing with no role selected, leaving Pi\'s prompt alone', async () => {
    const { hooks } = await load()
    const { ctx } = context()
    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })
})

describe('/role <name>', () => {
  it('selects a role, which is then applied to the next turn', async () => {
    await userRole('code-reviewer', 'You are a meticulous code reviewer.')
    const { hooks, command } = await load()
    const { ctx, notes } = context()

    await command.handler('code-reviewer', ctx)
    assert.match(notes.at(-1)!.message, /code-reviewer/)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('You are a meticulous code reviewer.'))
  })

  it('rejects an unknown name without changing the selection', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks, command } = await load()
    const { ctx, notes } = context()

    await command.handler('nonexistent', ctx)
    assert.equal(notes.at(-1)!.type, 'error')
    assert.match(notes.at(-1)!.message, /code-reviewer/, 'the error should list what is available')
    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })

  it('reports the searched paths when there are no roles at all', async () => {
    const { command } = await load()
    const { ctx, notes } = context()

    await command.handler('', ctx)
    assert.equal(notes.at(-1)!.type, 'warning')
    assert.match(notes.at(-1)!.message, /No roles found/)
    assert.match(notes.at(-1)!.message, /\.pi[/\\]roles/, 'it should say where it looked')
  })

  it('clears the selection on `none`, reverting to Pi\'s prompt', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks, command } = await load()
    const { ctx } = context()

    await command.handler('code-reviewer', ctx)
    await command.handler('none', ctx)

    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })

  // Clearing must work even after all role files have been deleted.
  it('clears even when no role files exist', async () => {
    const { command } = await load()
    const { ctx, notes } = context()
    await command.handler('none', ctx)
    assert.match(notes.at(-1)!.message, /cleared/i)
  })

  it('offers role names and `none` as argument completions', async () => {
    await userRole('code-reviewer', 'x')
    await userRole('technical-lead', 'x')
    const { command } = await load()

    const all = await command.getArgumentCompletions!('')
    assert.deepEqual(all!.map((i) => i.value), ['code-reviewer', 'technical-lead', 'none'])

    const filtered = await command.getArgumentCompletions!('tech')
    assert.deepEqual(filtered!.map((i) => i.value), ['technical-lead'])
  })
})

describe('/role with no argument', () => {
  it('offers a menu of roles with a clearing entry first', async () => {
    await userRole('code-reviewer', 'x')
    await userRole('product-manager', 'x')
    const { command } = await load()
    const { ctx, offered } = context({ select: async () => undefined })

    await command.handler('', ctx)

    assert.equal(offered.length, 1)
    assert.match(offered[0]![0]!, /none/, 'the first entry should clear the role')
    assert.deepEqual(offered[0]!.slice(1), ['code-reviewer', 'product-manager'])
  })

  it('applies the chosen role', async () => {
    await userRole('software-tester', 'You are a software tester.')
    const { hooks, command } = await load()
    const { ctx } = context({ select: async () => 'software-tester' })

    await command.handler('', ctx)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('You are a software tester.'))
  })

  // Esc preserves the role. Choosing "none" clears it.
  it('leaves the current role alone when the menu is dismissed', async () => {
    await userRole('software-tester', 'TESTER')
    const { hooks, command } = await load()
    const { ctx } = context({ select: async () => undefined })

    await command.handler('software-tester', ctx)
    await command.handler('', ctx)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('TESTER'))
  })

  it('clears when the menu\'s none entry is chosen', async () => {
    await userRole('software-tester', 'TESTER')
    const { hooks, command } = await load()
    const { ctx } = context({ select: async (_t, choices) => choices[0] })

    await command.handler('software-tester', ctx)
    await command.handler('', ctx)

    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })

  it('directs the user to the named form when there is no interactive UI', async () => {
    await userRole('software-tester', 'x')
    const { command } = await load()
    const { ctx, notes, offered } = context({ hasUI: false })

    await command.handler('', ctx)

    assert.equal(offered.length, 0, 'no menu without a UI to show it in')
    assert.equal(notes.at(-1)!.type, 'error')
    assert.match(notes.at(-1)!.message, /\/role <name>/)
  })
})

describe('applying a role each turn', () => {
  // Body edits take effect on the next turn without another selection.
  it('picks up an edit to the role file with no re-selection', async () => {
    await userRole('code-reviewer', 'FIRST-VERSION')
    const { hooks, command } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)

    const before = await runTurn(hooks, ctx)
    assert.ok(before.startsWith('FIRST-VERSION'))

    await userRole('code-reviewer', 'SECOND-VERSION')

    const after = await runTurn(hooks, ctx)
    assert.ok(after.startsWith('SECOND-VERSION'))
  })

  it('lets a project role shadow a user role of the same name', async () => {
    await userRole('software-architect', 'USER-VERSION')
    await projectRole('software-architect', 'PROJECT-VERSION')
    const { hooks, command } = await load()
    const { ctx } = context()

    await command.handler('software-architect', ctx)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('PROJECT-VERSION'))
  })

  it('composes the role with the project context Pi supplied', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks, command } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)

    const prompt = await runTurn(hooks, ctx, { contextFiles: [{ path: 'AGENTS.md', content: 'PROJECT-CONVENTIONS' }] })
    assert.ok(prompt.includes('PROJECT-CONVENTIONS'), 'AGENTS.md must survive the role swap')
  })

  describe('when the role file goes missing', () => {
    it('falls back to Pi\'s prompt and warns exactly once', async () => {
      await userRole('code-reviewer', 'REVIEWER')
      const { hooks, command } = await load()
      const { ctx, notes } = context()
      await command.handler('code-reviewer', ctx)
      const notesBefore = notes.length

      await rm(join(home, '.pi', 'roles', 'code-reviewer.md'))

      assert.equal(await runTurn(hooks, ctx), defaultPrompt())
      assert.equal(await runTurn(hooks, ctx), defaultPrompt())

      const warnings = notes.slice(notesBefore).filter((n) => n.type === 'warning')
      assert.equal(warnings.length, 1, 'a deleted file must not warn on every turn')
      assert.match(warnings[0]!.message, /code-reviewer/)
    })

    // A file may briefly disappear while the user edits it.
    it('keeps the selection, so the role resumes if the file returns', async () => {
      await userRole('code-reviewer', 'REVIEWER')
      const { hooks, command } = await load()
      const { ctx } = context()
      await command.handler('code-reviewer', ctx)

      await rm(join(home, '.pi', 'roles', 'code-reviewer.md'))
      await runTurn(hooks, ctx)

      await userRole('code-reviewer', 'RESTORED')
      const prompt = await runTurn(hooks, ctx)
      assert.ok(prompt.startsWith('RESTORED'))
    })

    it('treats a file emptied to whitespace as unavailable', async () => {
      await userRole('code-reviewer', '   \n\n  ')
      const { hooks, command } = await load()
      const { ctx } = context()
      await command.handler('code-reviewer', ctx)

      assert.equal(await runTurn(hooks, ctx), defaultPrompt())
    })
  })
})

describe('role front-matter', () => {
  const withSettings = [
    '---',
    'provider: anthropic',
    'model: claude-sonnet-5',
    'thinking: high',
    '---',
    'You are a meticulous code reviewer.',
  ].join('\n')

  it('applies the declared settings when the role is selected', async () => {
    await userRole('code-reviewer', withSettings)
    const { command, applied } = await load()
    const { ctx } = context()

    await command.handler('code-reviewer', ctx)

    assert.equal(applied.model, 'claude-sonnet-5')
    assert.equal(applied.thinking, 'high')
  })

  // Configuration must not reach the model as instructions.
  it('keeps the front-matter block out of the system prompt', async () => {
    await userRole('code-reviewer', withSettings)
    const { hooks, command } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('You are a meticulous code reviewer.'))
    assert.equal(prompt.includes('claude-sonnet-5'), false)
    assert.equal(prompt.includes('provider'), false)
  })

  it('names what it changed in the confirmation', async () => {
    await userRole('code-reviewer', withSettings)
    const { command } = await load()
    const { ctx, notes } = context()

    await command.handler('code-reviewer', ctx)

    const confirmation = notes.find((n) => n.type === 'info')!
    assert.match(confirmation.message, /anthropic\/claude-sonnet-5/)
    assert.match(confirmation.message, /thinking: high/)
  })

  it('selects the role and warns when part of its front-matter is unusable', async () => {
    await userRole('code-reviewer', '---\nthinking: ludicrous\n---\nYou are a reviewer.')
    const { hooks, command } = await load()
    const { ctx, notes } = context()

    await command.handler('code-reviewer', ctx)

    assert.ok(notes.some((n) => n.type === 'warning' && /thinking/.test(n.message)))

    // An invalid setting must leave the prompt usable.
    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('You are a reviewer.'))
  })

  it('applies nothing for a role with no front-matter', async () => {
    await userRole('code-reviewer', 'You are a reviewer.')
    const { command, applied } = await load()
    const { ctx } = context()

    await command.handler('code-reviewer', ctx)

    assert.deepEqual(applied.calls, [])
  })

  // Applying settings every turn would override manual changes.
  it('does not re-apply settings on every turn', async () => {
    await userRole('code-reviewer', withSettings)
    const { hooks, command, applied } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)
    const afterSelect = applied.calls.length

    await runTurn(hooks, ctx)
    await runTurn(hooks, ctx)

    assert.equal(applied.calls.length, afterSelect, 'turns must not re-push settings')
  })

  // Clearing the role keeps the settings in effect.
  it('leaves the settings in place when the role is cleared', async () => {
    await userRole('code-reviewer', withSettings)
    const { command, applied } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)
    const afterSelect = [...applied.calls]

    await command.handler('none', ctx)

    assert.deepEqual(applied.calls, afterSelect, 'clearing must not restore anything')
    assert.equal(applied.model, 'claude-sonnet-5')
  })

  it('reports a model the registry cannot resolve', async () => {
    await userRole('reviewer', '---\nprovider: nope\nmodel: nope\n---\nBody.')
    const { command } = await load()
    const { ctx, notes } = context({ modelFound: false })

    await command.handler('reviewer', ctx)

    assert.ok(notes.some((n) => n.type === 'warning' && /not in the registry/.test(n.message)))
  })

  // Only front-matter edits require another selection.
  it('picks up edited front-matter on re-selection', async () => {
    await userRole('reviewer', '---\nthinking: low\n---\nBody.')
    const { command, applied } = await load()
    const { ctx } = context()
    await command.handler('reviewer', ctx)
    assert.equal(applied.thinking, 'low')

    await userRole('reviewer', '---\nthinking: max\n---\nBody.')
    await command.handler('reviewer', ctx)
    assert.equal(applied.thinking, 'max')
  })
})

// `skill-session.test.ts` covers when each switch happens.
describe('loading a skill that suggests a role', () => {
  const role = '---\nprovider: anthropic\nmodel: claude-sonnet-5\nthinking: high\n---\nREVIEWER'

  it('selects the role, and says which skill asked for it', async () => {
    await userRole('code-reviewer', role)
    const { hooks, entries, applied } = await load()
    const { ctx, notes } = context()

    assert.ok((await loadSkill(hooks, ctx, 'code-reviewer')).startsWith('REVIEWER'))

    assert.deepEqual(applied.calls, ['setModel', 'setThinkingLevel'])
    assert.deepEqual(entries, [{ customType: 'role-selection', data: { role: 'code-reviewer' } }])
    assert.equal(notes.length, 1)
    assert.match(notes[0]!.message, /code-reviewer, for the "audit" skill/)
  })

  // The user may have picked another model since the role was selected.
  it('leaves the settings alone if the role is already active', async () => {
    await userRole('code-reviewer', role)
    const { hooks, command, applied } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)
    const afterSelect = applied.calls.length

    await loadSkill(hooks, ctx, 'code-reviewer')

    assert.equal(applied.calls.length, afterSelect)
  })

  it('warns once about an unknown role, and keeps the current one', async () => {
    await userRole('technical-lead', 'LEAD')
    const { hooks, command } = await load()
    const { ctx, notes } = context()
    await command.handler('technical-lead', ctx)
    const notesBefore = notes.length

    assert.ok((await loadSkill(hooks, ctx, 'nonexistent')).startsWith('LEAD'))

    const added = notes.slice(notesBefore)
    assert.equal(added.length, 1)
    assert.equal(added[0]!.type, 'warning')
    assert.match(added[0]!.message, /"audit".*nonexistent/)
  })

  it('sets the thinking level even if the model is unavailable', async () => {
    await userRole('code-reviewer', role)
    const { hooks, applied } = await load()
    const { ctx, notes } = context({ modelFound: false })

    await loadSkill(hooks, ctx, 'code-reviewer')

    assert.deepEqual(applied.calls, ['setThinkingLevel'])
    assert.equal(applied.thinking, 'high')
    assert.ok(notes.some((n) => n.type === 'warning' && /model is unchanged/.test(n.message)))
  })
})

describe('session state', () => {
  it('records each selection in the session, so a resume can restore it', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { command, entries } = await load()
    const { ctx } = context()

    await command.handler('code-reviewer', ctx)
    assert.deepEqual(entries.at(-1), { customType: 'role-selection', data: { role: 'code-reviewer' } })

    await command.handler('none', ctx)
    assert.deepEqual(entries.at(-1), { customType: 'role-selection', data: { role: null } })
  })

  it('restores the last selection on session_start', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks } = await load()
    const { ctx } = context({
      sessionEntries: [
        { type: 'custom', customType: 'role-selection', data: { role: 'product-manager' } },
        { type: 'custom', customType: 'role-selection', data: { role: 'code-reviewer' } },
      ],
    })

    await hooks.get('session_start')!({ type: 'session_start', reason: 'resume' } as never, ctx)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('REVIEWER'), 'the LAST entry should win')
  })

  it('honors a recorded clear rather than reviving an older role', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks } = await load()
    const { ctx } = context({
      sessionEntries: [
        { type: 'custom', customType: 'role-selection', data: { role: 'code-reviewer' } },
        { type: 'custom', customType: 'role-selection', data: { role: null } },
      ],
    })

    await hooks.get('session_start')!({ type: 'session_start', reason: 'resume' } as never, ctx)
    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })

  // Switching sessions must discard the previous session's role.
  it('does not leak a role into a session that never selected one', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks, command } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)

    const fresh = context({ sessionEntries: [] })
    await hooks.get('session_start')!({ type: 'session_start', reason: 'new' } as never, fresh.ctx)

    assert.equal(await runTurn(hooks, fresh.ctx), defaultPrompt())
  })

  it('ignores unrelated and malformed session entries', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks } = await load()
    const { ctx } = context({
      sessionEntries: [
        { type: 'custom', customType: 'role-selection', data: { role: 'code-reviewer' } },
        { type: 'custom', customType: 'something-else', data: { role: 'product-manager' } },
        { type: 'custom', customType: 'role-selection' },
        { type: 'custom', customType: 'role-selection', data: { role: 42 } },
        { type: 'message' },
      ],
    })

    await hooks.get('session_start')!({ type: 'session_start', reason: 'resume' } as never, ctx)

    const prompt = await runTurn(hooks, ctx)
    assert.ok(prompt.startsWith('REVIEWER'), 'malformed entries should be skipped, not fatal')
  })

  it('survives a session manager that will not yield entries', async () => {
    const { hooks } = await load()
    const ctx = {
      cwd,
      hasUI: true,
      ui: { notify: () => {}, select: async () => undefined },
      sessionManager: { getEntries: () => { throw new Error('no session') } },
    } as never

    await hooks.get('session_start')!({ type: 'session_start', reason: 'startup' } as never, ctx)
    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })

  it('drops the in-memory role at shutdown', async () => {
    await userRole('code-reviewer', 'REVIEWER')
    const { hooks, command } = await load()
    const { ctx } = context()
    await command.handler('code-reviewer', ctx)

    await hooks.get('session_shutdown')!({ type: 'session_shutdown' } as never, ctx)

    assert.equal(await runTurn(hooks, ctx), defaultPrompt())
  })
})
