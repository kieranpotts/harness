/**
 * Find the skills loaded into a session, and the role that each one suggests.
 *
 * A skill suggests a role with a `role` key under `metadata`, in the
 * front-matter of its `SKILL.md`. The Agent Skills specification allows any keys
 * there, and Pi ignores them. See ADR 0012.
 *
 * Only match skills that Pi has registered. Reading any other `SKILL.md`, such
 * as one that the user is editing, doesn't load a skill.
 */

import { parseFrontmatter, parseSkillBlock } from '@earendil-works/pi-coding-agent'
import type { ExtensionAPI, TurnEndEvent } from '@earendil-works/pi-coding-agent'
import { join, resolve } from 'node:path'

/** Pi's prefix for the commands that load skills. */
const COMMAND_PREFIX = 'skill:'

/** A skill that Pi has registered. */
export interface Skill {
  name: string
  /** Absolute path to its `SKILL.md`. */
  path: string
}

/** Directories for resolving the paths that a model passes to `read`. */
export interface BaseDirs {
  cwd: string
  home: string
}

/** List the registered skills. */
export function registeredSkills (pi: Pick<ExtensionAPI, 'getCommands'>): Skill[] {
  return pi.getCommands()
    .filter((command) => command.source === 'skill')
    .map((command) => ({
      name: command.name.slice(COMMAND_PREFIX.length),
      path: command.sourceInfo.path,
    }))
}

/** Find the skill that a `/skill:name` command expanded to, if any. */
export function skillInPrompt (text: string, skills: Skill[]): Skill | undefined {
  const block = parseSkillBlock(text)
  if (block === null) return undefined
  return skills.find((skill) => skill.path === block.location)
}

/** List the skills that the model loaded with `read` in a turn, in order. */
export function skillsReadInTurn (
  turn: Pick<TurnEndEvent, 'message' | 'toolResults'>,
  skills: Skill[],
  dirs: BaseDirs
): Skill[] {
  if (turn.message.role !== 'assistant') return []

  const succeeded = new Set(turn.toolResults
    .filter((result) => !result.isError)
    .map((result) => result.toolCallId))

  return turn.message.content.flatMap((part) => {
    if (part.type !== 'toolCall' || part.name !== 'read' || !succeeded.has(part.id)) return []
    const { path } = part.arguments
    if (typeof path !== 'string') return []
    const absolute = resolvePath(path, dirs)
    return skills.filter((skill) => skill.path === absolute)
  })
}

/** Read the role name from the text of a `SKILL.md`, if it has one. */
export function parseSkillRole (text: string): string | undefined {
  let metadata: unknown
  try {
    metadata = parseFrontmatter(text).frontmatter.metadata
  } catch {
    // Pi doesn't load skills with invalid YAML, and reports them itself.
    return undefined
  }
  if (typeof metadata !== 'object' || metadata === null) return undefined

  const { role } = metadata as Record<string, unknown>
  if (typeof role !== 'string') return undefined
  const trimmed = role.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/** Resolve a path in the forms that Pi's `read` tool accepts. */
function resolvePath (path: string, { cwd, home }: BaseDirs): string {
  return path.startsWith('~/') ? join(home, path.slice(2)) : resolve(cwd, path)
}
