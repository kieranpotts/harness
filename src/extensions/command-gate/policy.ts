/**
 * Classify a command before `register-bash.ts` asks for approval or runs it.
 *
 * Reject malformed commands, disallowed operators, and fenced paths first.
 * Otherwise, ask about unlisted programs and sensitive filenames. All other
 * commands can run directly.
 *
 * The runner must pass the tokens directly to the program. A shell could
 * expand literal arguments such as `*` or `$(…)` after these checks.
 */

import { isAbsolute, relative, resolve, sep } from 'node:path'
import { sensitiveToken } from './sensitive-files.ts'

/** Reject these characters even inside quotes. */
const CONTROL_OPERATORS = ['|', '&', ';', '<', '>', '`', '\n']

/**
 * Fixed program names for common inspection tasks. This list doesn't restrict
 * options or guarantee read-only behavior. Sensitive filenames and fenced
 * paths still trigger checks.
 */
export const ALWAYS_ALLOWED: readonly string[] = [
  'ls', 'cat', 'head', 'tail', 'grep', 'find', 'wc', 'file', 'pwd', 'echo',
  'which', 'stat', 'diff', 'tree', 'sort', 'uniq', 'cut', 'basename', 'dirname',
]

/**
 * Default additions to the fixed list. Both programs can change files or run
 * other commands. Set `COMMAND_GATE_ALLOWLIST=` to require approval for both.
 */
export const DEFAULT_EXTRA_ALLOWED: readonly string[] = ['git', 'make']

/** No directories are fenced by default. */
export const DEFAULT_FENCED_ROOTS: readonly string[] = []

/** Configurable checks and the working directory shared with the runner. */
export interface CommandPolicy {
  /** Additional program names that pass the program check. */
  allowlist: readonly string[]
  /** Absolute directories no command argument may resolve into. */
  fencedRoots: readonly string[]
  /**
   * Resolve relative tokens against the directory where the command will run.
   */
  cwd: string
}

/** The default policy for a given working directory. */
export function defaultPolicy (cwd: string): CommandPolicy {
  return { allowlist: DEFAULT_EXTRA_ALLOWED, fencedRoots: DEFAULT_FENCED_ROOTS, cwd }
}

/** Outcome of vetting a command. */
export type CommandVerdict =
  | { action: 'allow', program: string, args: string[] }
  | {
    action: 'confirm'
    program: string
    args: string[]
    reason: string
    /** First token that matches a sensitive filename, if any. */
    sensitive?: string
  }
  | { action: 'deny', reason: string }

/**
 * Split on whitespace outside single or double quotes. Quotes group arguments
 * without enabling shell expansion. Return `null` for an unclosed quote.
 */
export function tokenize (command: string): string[] | null {
  const tokens: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  let started = false

  for (const ch of command) {
    if (quote) {
      if (ch === quote) quote = null
      else current += ch
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; started = true; continue }
    if (/\s/.test(ch)) {
      if (started) { tokens.push(current); current = ''; started = false }
      continue
    }
    current += ch
    started = true
  }
  if (quote) return null // unbalanced quote
  if (started) tokens.push(current)
  return tokens
}

/** Find disallowed operators before tokenization removes quotes. */
export function offendingOperators (command: string): string[] {
  return CONTROL_OPERATORS.filter((op) => command.includes(op))
}

/**
 * Test path containment, including the root itself. Comparing path components
 * keeps a sibling such as `/work-old` from matching `/work`.
 */
export function isWithin (root: string, target: string): boolean {
  const rel = relative(resolve(root), target)
  if (rel === '') return true
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

/**
 * Return the first token that resolves to a fenced path. Treat every token,
 * including the program name, as a possible path. Resolution is lexical and
 * doesn't follow symbolic links.
 */
export function fencedToken (tokens: readonly string[], policy: CommandPolicy): string | undefined {
  for (const token of tokens) {
    const target = isAbsolute(token) ? resolve(token) : resolve(policy.cwd, token)
    if (policy.fencedRoots.some((root) => isWithin(root, target))) return token
  }
  return undefined
}

/** Check the program name independently of the path and filename checks. */
export function isAllowedProgram (program: string, policy: CommandPolicy): boolean {
  return ALWAYS_ALLOWED.includes(program) || policy.allowlist.includes(program)
}

/** Apply all denial rules before considering either reason to prompt. */
export function vetCommand (command: string, policy: CommandPolicy): CommandVerdict {
  const trimmed = command.trim()
  if (trimmed === '') return { action: 'deny', reason: 'empty command' }

  const offenders = offendingOperators(trimmed)
  if (offenders.length > 0) {
    const shown = offenders.map((o) => (o === '\n' ? '\\n' : o)).join(' ')
    return { action: 'deny', reason: `command contains disallowed shell operators: ${shown}` }
  }

  const tokens = tokenize(trimmed)
  if (tokens === null) return { action: 'deny', reason: 'unbalanced quotes in command' }

  const program = tokens[0]
  if (program === undefined) return { action: 'deny', reason: 'no program in command' }

  const fenced = fencedToken(tokens, policy)
  if (fenced !== undefined) {
    return { action: 'deny', reason: `command reaches into a fenced path: ${fenced}` }
  }

  const args = tokens.slice(1)

  /* An allowed program can still name a sensitive file. */
  const sensitive = sensitiveToken(tokens)
  const unknownProgram = !isAllowedProgram(program, policy)

  if (sensitive === undefined && !unknownProgram) return { action: 'allow', program, args }

  const reasons: string[] = []
  if (unknownProgram) reasons.push(`program not on allow-list: ${program}`)
  if (sensitive !== undefined) reasons.push(`touches sensitive file: ${sensitive}`)

  return {
    action: 'confirm',
    program,
    args,
    reason: reasons.join('; '),
    ...(sensitive !== undefined ? { sensitive } : {}),
  }
}

/** Show enough of a command to review typical inline scripts. */
const PROMPT_DETAIL_MAX = 2000

/** Tell the user how many characters the dialog omits from a long command. */
export function describeForPrompt (command: string): string {
  if (command.length <= PROMPT_DETAIL_MAX) return command
  const hidden = command.length - PROMPT_DETAIL_MAX
  return `${command.slice(0, PROMPT_DETAIL_MAX)}\n\n[${hidden} more characters not shown]`
}

/**
 * Build a policy from comma-separated environment values.
 *
 * A blank allow-list removes the default additions. A blank fence retains the
 * default so an empty value can't accidentally remove restrictions. Use `none`
 * to clear the fence explicitly.
 */
export function buildPolicy (envAllowlist: string | undefined, envFence: string | undefined, cwd: string): CommandPolicy {
  const allowlist: readonly string[] = envAllowlist === undefined
    ? DEFAULT_EXTRA_ALLOWED
    : envAllowlist.split(',').map((s) => s.trim()).filter(Boolean)

  let fencedRoots: readonly string[] = DEFAULT_FENCED_ROOTS
  if (envFence && envFence.trim() !== '') {
    fencedRoots = envFence.trim() === 'none'
      ? []
      : envFence.split(',').map((s) => s.trim()).filter(Boolean)
  }

  return { allowlist, fencedRoots, cwd }
}
