/**
 * Check that a role replaces Pi's identity and documentation references, and
 * leaves the rest of Pi's prompt unchanged.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createSyntheticSourceInfo, type BuildSystemPromptOptions, type Skill } from '@earendil-works/pi-coding-agent'
import { applyRolePrompt, applyRoleToTranscript } from '../../../src/extensions/role-switcher/prompt.ts'
import { buildSystemPrompt, buildSystemPromptSections, promptEvent } from './pi-prompt.ts'

const ROLE = 'You are a meticulous code reviewer.'

const skills: Skill[] = [{
  name: 'dataviz',
  description: 'Charting guidance',
  filePath: '/w/.pi/skills/dataviz/SKILL.md',
  baseDir: '/w/.pi/skills/dataviz',
  sourceInfo: createSyntheticSourceInfo('/w/.pi/skills/dataviz/SKILL.md', { source: 'project' }),
  disableModelInvocation: false,
}]

/** Options that fill every section of Pi's prompt. */
const everything: BuildSystemPromptOptions = {
  cwd: '/workspace',
  selectedTools: ['read', 'bash', 'edit', 'write'],
  toolSnippets: { read: 'read a file', bash: 'run a command', edit: 'edit a file', write: 'write a file' },
  toolGuidelines: { read: ['READ-RULE'], edit: ['EDIT-RULE', 'READ-RULE'], grep: ['INACTIVE-RULE'] },
  promptGuidelines: ['NEVER-COMMIT'],
  appendSystemPrompt: 'EXTRA-INSTRUCTION',
  contextFiles: [{ path: '/workspace/AGENTS.md', content: 'PROJECT-CONVENTIONS' }],
  sections: { mcp_servers: 'SERVER-LIST' },
  model: { id: 'model-id', name: 'Model Name', provider: 'acme' },
  skills,
}

/** Pi's sections after applying the role to the given options. */
function applied (options: BuildSystemPromptOptions, role = ROLE): Record<string, string> {
  const event = promptEvent(options)
  applyRolePrompt(role, event)
  return buildSystemPromptSections(event.systemPromptOptions)
}

describe('applyRolePrompt', () => {
  describe('changes only the preamble and the docs', () => {
    const cases: Record<string, BuildSystemPromptOptions> = {
      'the minimum options': { cwd: '/workspace' },
      'every option': everything,
      'no tools': { ...everything, selectedTools: [] },
      'bash as the skill reader': { ...everything, selectedTools: ['bash'] },
      'hidden tools': { ...everything, hiddenTools: ['read', 'edit'] },
      'a custom section that replaces a standard one': { ...everything, sections: { rules: 'CUSTOM-RULES' } },
    }

    for (const [name, options] of Object.entries(cases)) {
      it(`with ${name}`, () => {
        const { preamble, docs, ...rest } = buildSystemPromptSections(options)
        assert.ok(preamble && docs && rest.tools && rest.rules, 'Pi has renamed a section that roles depend on')
        assert.deepEqual(applied(options), { preamble: ROLE, ...rest })
      })
    }
  })

  it('leads with the role text, so the identity is the first thing read', () => {
    const event = promptEvent(everything)
    applyRolePrompt(ROLE, event)
    assert.ok(event.systemPrompt.startsWith(`${ROLE}\n\n`))
  })

  it('trims the role file, so a trailing newline does not shift the layout', () => {
    assert.equal(applied(everything, `\n\n${ROLE}\n\n`).preamble, ROLE)
  })

  it('replaces a custom prompt from SYSTEM.md, but still adds the tools and rules', () => {
    assert.deepEqual(applied({ ...everything, customPrompt: 'SYSTEM-MD' }), applied(everything))
  })

  it('replaces a prompt that another extension forced', () => {
    const event = promptEvent({ ...everything, forceSystemPrompt: 'FORCED' })
    applyRolePrompt(ROLE, event)
    assert.ok(event.systemPrompt.startsWith(ROLE))
    assert.equal(event.systemPrompt.includes('FORCED'), false)
  })

  // Pi's built-in extensions add their sections after this extension runs.
  it('keeps sections that later extensions add', () => {
    const event = promptEvent({ cwd: '/w' })
    applyRolePrompt(ROLE, event)
    event.systemPromptOptions.sections.codemode = 'SCRIPT-TOOLS'
    assert.ok(event.systemPrompt.includes('<codemode>\nSCRIPT-TOOLS\n</codemode>'))
  })

  it('leaves out the tools and rules, rather than failing, if Pi has none', () => {
    const { systemPromptOptions } = promptEvent({ cwd: '/w' })
    applyRolePrompt(ROLE, { systemPrompt: 'UNKNOWN-FORMAT', systemPromptOptions })
    assert.ok(buildSystemPrompt(systemPromptOptions).startsWith(ROLE))
    assert.deepEqual(systemPromptOptions.sections, {})
  })
})

describe('applyRoleToTranscript', () => {
  const user = { role: 'user', content: 'hi', timestamp: 0 }
  const system = (sections: Record<string, string | null>): object => ({ role: 'system', content: '', sections, timestamp: 0 })
  const apply = (messages: object[]): unknown => applyRoleToTranscript(`${ROLE}\n`, messages as never)

  it('replaces the identity and the docs, and keeps everything else', () => {
    assert.deepEqual(
      apply([system({ preamble: 'PI', tools: 'TOOLS', docs: 'DOCS', cwd: '/w' }), user]),
      [system({ preamble: ROLE, tools: 'TOOLS', cwd: '/w' }), user]
    )
  })

  // Models that accept later system messages would otherwise see both roles.
  it('removes earlier roles from later system messages', () => {
    assert.deepEqual(
      apply([system({ preamble: 'PI' }), user, system({ preamble: 'OLD', docs: null }), system({ preamble: 'OLD', cwd: '/x' })]),
      [system({ preamble: ROLE }), user, system({ cwd: '/x' })]
    )
  })

  it('does not modify the messages it is given', () => {
    const messages = [system({ preamble: 'PI', docs: 'DOCS' })]
    apply(messages)
    assert.deepEqual(messages, [system({ preamble: 'PI', docs: 'DOCS' })])
  })
})
