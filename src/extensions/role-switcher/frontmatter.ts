/**
 * Separate optional YAML settings from the Markdown prompt body.
 *
 * Report invalid settings to the caller so a typo doesn't silently change the
 * role's behavior. A malformed but delimited block can be discarded while
 * preserving the prompt.
 */

import { parseFrontmatter } from '@earendil-works/pi-coding-agent'

/**
 * Pi's coding agent package doesn't re-export `ThinkingLevel`. Derive the
 * local type and validator from the same list and check it when upgrading Pi.
 */
const THINKING_LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const

/** A thinking level, structurally identical to Pi's own `ThinkingLevel`. */
export type ThinkingLevel = typeof THINKING_LEVELS[number]

/** Omitted settings retain their current values. */
export interface RoleSettings {
  /** Provider ID, required with `model`. */
  provider?: string
  /** Model ID, required with `provider`. */
  model?: string
  /** Thinking level to switch to. */
  thinking?: ThinkingLevel
  /** Replace the active tool set. An empty list disables all tools. */
  tools?: string[]
}

/** Parsed role and any validation problems. */
export interface ParsedRole {
  settings: RoleSettings
  /** The prompt text, with any front-matter block removed. */
  body: string
  /** Warnings to show when the user selects the role. */
  problems: string[]
}

/** Parse a role, preserving the body if the YAML is invalid. */
export function parseRole (text: string): ParsedRole {
  const problems: string[] = []

  let frontmatter: Record<string, unknown>
  let body: string
  try {
    const parsed = parseFrontmatter(text)
    frontmatter = parsed.frontmatter
    body = parsed.body
  } catch {
    /*
     * Exclude malformed front-matter from the prompt when both delimiters
     * exist.
     */
    problems.push('the front-matter block is not valid YAML, so no settings were applied')
    return { settings: {}, body: stripBlock(text), problems }
  }

  return { settings: readSettings(frontmatter, problems), body, problems }
}

/** Validate known settings and ignore unrelated keys. */
function readSettings (frontmatter: Record<string, unknown>, problems: string[]): RoleSettings {
  const settings: RoleSettings = {}

  /*
   * Model IDs can occur under multiple providers. The registry needs both
   * keys.
   */
  const provider = readString(frontmatter.provider)
  const model = readString(frontmatter.model)
  if (provider !== undefined && model !== undefined) {
    settings.provider = provider
    settings.model = model
  } else if (model !== undefined) {
    problems.push('`model` needs a `provider` alongside it, so the model was not changed')
  } else if (provider !== undefined) {
    problems.push('`provider` needs a `model` alongside it, so the model was not changed')
  }

  if (frontmatter.thinking !== undefined) {
    const thinking = readString(frontmatter.thinking)
    if (thinking !== undefined && isThinkingLevel(thinking)) {
      settings.thinking = thinking
    } else {
      problems.push(`\`thinking\` must be one of ${THINKING_LEVELS.join(', ')}`)
    }
  }

  if (frontmatter.tools !== undefined) {
    const tools = readStringArray(frontmatter.tools)
    if (tools === undefined) {
      problems.push('`tools` must be a list of tool names')
    } else {
      settings.tools = tools
    }
  }

  return settings
}

/** Narrow a string to a thinking level Pi will accept. */
function isThinkingLevel (value: string): value is ThinkingLevel {
  return (THINKING_LEVELS as readonly string[]).includes(value)
}

/** A non-empty string, or `undefined` for anything else. */
function readString (value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/** Accept an empty list, but reject the whole list if any name is invalid. */
function readStringArray (value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const strings: string[] = []
  for (const entry of value) {
    const name = readString(entry)
    if (name === undefined) return undefined
    strings.push(name)
  }
  return strings
}

/**
 * Recover the body after a YAML parse error. Without a closing delimiter,
 * preserve the text because the start of the body is unknown.
 */
function stripBlock (text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (!normalized.startsWith('---')) return normalized

  const end = normalized.indexOf('\n---', 3)
  if (end === -1) return normalized

  return normalized.slice(end + 4).trim()
}
