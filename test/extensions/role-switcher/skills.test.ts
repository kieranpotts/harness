/**
 * Check which skills count as loaded, and how their suggested roles are read.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseSkillRole,
  registeredSkills,
  skillInPrompt,
  skillsReadInTurn,
} from '../../../src/extensions/role-switcher/skills.ts'

const AUDIT = { name: 'audit', path: '/home/me/.pi/agent/skills/audit/SKILL.md' }
const PLAN = { name: 'plan', path: '/work/app/.pi/skills/plan/SKILL.md' }
const SKILLS = [AUDIT, PLAN]
const DIRS = { cwd: '/work/app', home: '/home/me' }

/** A turn in which the model made these calls. */
function turn (calls: Array<{ name?: string, path?: unknown, isError?: boolean }>): never {
  return {
    message: {
      role: 'assistant',
      content: calls.map(({ name = 'read', path }, i) => ({ type: 'toolCall', id: `${i}`, name, arguments: { path } })),
    },
    toolResults: calls.map(({ isError = false }, i) => ({ toolCallId: `${i}`, isError })),
  } as never
}

describe('registeredSkills', () => {
  it('lists skills only, without the command prefix', () => {
    const pi = {
      getCommands: () => [
        { name: 'role', source: 'extension', sourceInfo: { path: '/x/index.ts' } },
        { name: 'skill:audit', source: 'skill', sourceInfo: { path: AUDIT.path } },
      ],
    }
    assert.deepEqual(registeredSkills(pi as never), [AUDIT])
  })
})

describe('skillInPrompt', () => {
  const block = (path: string): string => `<skill name="audit" location="${path}">\nDo it.\n</skill>`

  it('finds the skill, with or without a request after it', () => {
    assert.equal(skillInPrompt(block(AUDIT.path), SKILLS), AUDIT)
    assert.equal(skillInPrompt(`${block(AUDIT.path)}\n\nthis repo`, SKILLS), AUDIT)
  })

  it('ignores ordinary text, and skills that are not registered', () => {
    assert.equal(skillInPrompt('audit this', SKILLS), undefined)
    assert.equal(skillInPrompt(block('/elsewhere/SKILL.md'), SKILLS), undefined)
  })
})

describe('skillsReadInTurn', () => {
  it('resolves absolute, home, and relative paths, in call order', () => {
    const calls = [{ path: '.pi/skills/plan/SKILL.md' }, { path: '~/.pi/agent/skills/audit/SKILL.md' }]
    assert.deepEqual(skillsReadInTurn(turn(calls), SKILLS, DIRS), [PLAN, AUDIT])
    assert.deepEqual(skillsReadInTurn(turn([{ path: AUDIT.path }]), SKILLS, DIRS), [AUDIT])
  })

  // Someone who maintains skills reads and edits their source files.
  it('ignores a SKILL.md that is not registered', () => {
    assert.deepEqual(skillsReadInTurn(turn([{ path: '/work/skills/audit/SKILL.md' }]), SKILLS, DIRS), [])
  })

  it('ignores failed reads, other tools, and malformed arguments', () => {
    const calls = [
      { path: AUDIT.path, isError: true },
      { name: 'edit', path: AUDIT.path },
      { path: 42 },
      {},
    ]
    assert.deepEqual(skillsReadInTurn(turn(calls), SKILLS, DIRS), [])
  })
})

describe('parseSkillRole', () => {
  it('reads the role', () => {
    assert.equal(parseSkillRole('---\nname: audit\nmetadata:\n  role: code-reviewer\n---\nBody'), 'code-reviewer')
  })

  it('returns nothing if the role is absent, blank, or not a string', () => {
    const lines = [
      '',
      'role: top-level',
      'metadata:',
      'metadata: text',
      'metadata: { author: me }',
      'metadata: { role: }',
      'metadata: { role: "  " }',
      'metadata: { role: [a] }',
      'metadata: { role: 7 }',
    ]
    for (const line of lines) {
      assert.equal(parseSkillRole(`---\nname: audit\n${line}\n---\nBody`), undefined, line)
    }
    assert.equal(parseSkillRole('metadata:\n  role: in-the-body'), undefined)
  })

  it('returns nothing for invalid YAML', () => {
    assert.equal(parseSkillRole('---\nmetadata: [\n---\nBody'), undefined)
  })
})
