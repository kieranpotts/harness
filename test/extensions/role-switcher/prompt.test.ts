/**
 * Check that replacing Pi's prompt preserves project instructions, skills,
 * tools, and the working directory, in the same form as Pi's own prompt.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createSyntheticSourceInfo, type BuildSystemPromptOptions, type Skill } from '@earendil-works/pi-coding-agent'
import { composeRolePrompt } from '../../../src/extensions/role-switcher/prompt.ts'
/*
 * Pi doesn't export its prompt builder. Import the file directly, so that an
 * upgrade that moves or changes it fails here.
 */
import { buildSystemPromptSections } from '../../../node_modules/@earendil-works/pi-coding-agent/dist/core/system-prompt.js'

const ROLE = 'You are a meticulous code reviewer.'

/** The working directory is the only required option. */
const bare: BuildSystemPromptOptions = { cwd: '/workspace' }

/** Options for a project with tool descriptions and project instructions. */
const full: BuildSystemPromptOptions = {
  cwd: '/workspace',
  selectedTools: ['read', 'bash', 'edit', 'write'],
  toolSnippets: {
    read: 'read a file',
    bash: 'run a command',
    edit: 'edit a file',
    write: 'write a file',
  },
  contextFiles: [{ path: '/workspace/AGENTS.md', content: 'PROJECT-CONVENTIONS' }],
}

const skills: Skill[] = [{
  name: 'dataviz',
  description: 'Charting guidance',
  filePath: '/w/.pi/skills/dataviz/SKILL.md',
  baseDir: '/w/.pi/skills/dataviz',
  sourceInfo: createSyntheticSourceInfo('/w/.pi/skills/dataviz/SKILL.md', { source: 'project' }),
  disableModelInvocation: false,
}]

/** Pi's prompt, with the role as the preamble and without Pi's own docs. */
function upstream (options: BuildSystemPromptOptions): string {
  const { preamble, docs, ...rest } = buildSystemPromptSections(options)
  assert.ok(preamble && docs, 'Pi no longer has the sections that a role replaces')
  return [ROLE, ...Object.values(rest)].join('\n\n')
}

describe('composeRolePrompt', () => {
  /* If these fail after an upgrade, update `prompt.ts` to match Pi. */
  describe('matches Pi\'s own prompt builder', () => {
    const everything: BuildSystemPromptOptions = {
      ...full,
      toolGuidelines: { read: ['READ-RULE'], edit: ['EDIT-RULE', 'READ-RULE'], grep: ['INACTIVE-RULE'] },
      promptGuidelines: ['NEVER-COMMIT', '  ', 'Be concise in your responses'],
      appendSystemPrompt: 'EXTRA-INSTRUCTION',
      sections: { mcp_servers: 'SERVER-LIST', empty: '' },
      model: { id: 'model-id', name: 'Model Name', provider: 'acme' },
      skills,
    }

    const cases: Record<string, BuildSystemPromptOptions> = {
      'the minimum options': bare,
      'every option': everything,
      'no tools': { ...everything, selectedTools: [] },
      'search tools': { ...everything, selectedTools: ['read', 'grep', 'find', 'ls'] },
      'bash as the skill reader': { ...everything, selectedTools: ['bash'] },
      'PowerShell only': { ...everything, selectedTools: ['powershell'] },
      'both shells': { ...everything, selectedTools: ['bash', 'powershell'] },
      'some hidden tools': { ...everything, hiddenTools: ['read', 'edit'] },
      'only hidden tools': { ...everything, hiddenTools: ['read', 'bash', 'edit', 'write'] },
      'a model named by its ID': { ...everything, model: { id: 'x', name: 'x', provider: 'acme' } },
      'a custom section that replaces a standard one': { ...everything, sections: { rules: 'CUSTOM-RULES' } },
      'a Windows working directory': { ...everything, cwd: 'C:\\Users\\k\\project' },
    }

    for (const [name, options] of Object.entries(cases)) {
      it(`with ${name}`, () => {
        assert.equal(composeRolePrompt(ROLE, options), upstream(options))
      })
    }
  })

  it('leads with the role text, so the identity is the first thing read', () => {
    assert.ok(composeRolePrompt(ROLE, bare).startsWith(ROLE))
  })

  it('trims the role file, so a trailing newline does not shift the layout', () => {
    assert.ok(composeRolePrompt(`\n\n${ROLE}\n\n`, bare).startsWith(ROLE))
  })

  /* A role must retain project context. */
  it('keeps the project context files a role would otherwise erase', () => {
    const prompt = composeRolePrompt(ROLE, full)
    assert.ok(prompt.includes('PROJECT-CONVENTIONS'))
    assert.ok(prompt.includes('<project_instructions path="/workspace/AGENTS.md">'))
    assert.ok(prompt.includes('</project_context>'))
  })

  it('keeps the working directory', () => {
    assert.ok(composeRolePrompt(ROLE, full).includes('<cwd>\n/workspace\n</cwd>'))
  })

  it('normalizes Windows separators in the cwd, as Pi does', () => {
    const prompt = composeRolePrompt(ROLE, { cwd: 'C:\\Users\\k\\project' })
    assert.ok(prompt.includes('<cwd>\nC:/Users/k/project\n</cwd>'))
  })

  /* Missing runtime data must not interrupt a turn. */
  it('omits the cwd section rather than throwing when there is no cwd', () => {
    const prompt = composeRolePrompt(ROLE, {} as BuildSystemPromptOptions)
    assert.equal(prompt.includes('<cwd>'), false)
    assert.ok(prompt.startsWith(ROLE))
  })

  it('appends appendSystemPrompt ahead of the project context, as Pi does', () => {
    const prompt = composeRolePrompt(ROLE, { ...full, appendSystemPrompt: 'EXTRA-INSTRUCTION' })
    assert.ok(prompt.indexOf('EXTRA-INSTRUCTION') < prompt.indexOf('PROJECT-CONVENTIONS'))
  })

  it('omits the project context block entirely when there are no context files', () => {
    assert.equal(composeRolePrompt(ROLE, bare).includes('<project_context>'), false)
  })

  describe('the tools list', () => {
    it('lists only tools that came with a snippet', () => {
      const prompt = composeRolePrompt(ROLE, {
        cwd: '/w',
        selectedTools: ['read', 'bash'],
        toolSnippets: { read: 'read a file' },
      })
      assert.ok(prompt.includes('- read: read a file'))
      assert.equal(prompt.includes('- bash'), false)
    })

    /* Make an empty tool list explicit. */
    it('says "(none)" when no tool has a snippet', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', selectedTools: [] })
      assert.ok(prompt.includes('<tools>\n(none)'))
    })

    it('notes that custom tools may exist beyond the list', () => {
      assert.ok(composeRolePrompt(ROLE, full).includes('Additional tools may be available.'))
    })
  })

  describe('the guidelines', () => {
    it('always ends with Pi\'s two standing guidelines, in order', () => {
      const prompt = composeRolePrompt(ROLE, bare)
      assert.ok(prompt.includes('- Be concise in your responses'))
      assert.ok(prompt.indexOf('- Be concise in your responses') < prompt.indexOf('- Show file paths clearly'))
    })

    it('adds the bash-exploration guideline when bash is the only search tool', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', selectedTools: ['bash'] })
      assert.ok(prompt.includes('- Use bash for file operations like ls, rg, find'))
    })

    it('omits it when a dedicated search tool is present', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', selectedTools: ['bash', 'grep'] })
      assert.equal(prompt.includes('Use bash for file operations'), false)
    })

    it('carries the caller\'s own guidelines through', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', promptGuidelines: ['NEVER-COMMIT'] })
      assert.ok(prompt.includes('- NEVER-COMMIT'))
    })

    it('drops blank guidelines rather than emitting an empty bullet', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', promptGuidelines: ['   ', ''] })
      assert.equal(prompt.includes('- \n'), false)
    })

    /* Match Pi's handling of duplicate guidelines. */
    it('de-duplicates, keeping the first occurrence', () => {
      const prompt = composeRolePrompt(ROLE, {
        cwd: '/w',
        promptGuidelines: ['Be concise in your responses', 'Be concise in your responses'],
      })
      assert.equal(prompt.split('- Be concise in your responses').length - 1, 1)
    })
  })

  describe('skills', () => {
    it('includes them when the read tool is available', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', skills })
      assert.ok(prompt.includes('dataviz'))
    })

    /* The agent can read a skill file with either `read` or `bash`. */
    it('omits them when no active tool can read them', () => {
      const prompt = composeRolePrompt(ROLE, { cwd: '/w', selectedTools: ['grep'], skills })
      assert.equal(prompt.includes('dataviz'), false)
    })
  })
})
