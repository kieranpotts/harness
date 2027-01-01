/**
 * Classify tool names and map confirmation outcomes to decisions without
 * relying on Pi or an interactive UI.
 */

/**
 * Suffix matching covers built-in names such as `write` and prefixed names
 * such as `mcp_write_file`.
 */
const MUTATING_SUFFIXES = ['write', 'edit', 'write_file', 'edit_file', 'move_file', 'create_directory']

/**
 * Check the tool name alone. The caller checks sensitive paths separately.
 */
export function requiresConfirmation (toolName: string): boolean {
  const lower = toolName.toLowerCase()
  return MUTATING_SUFFIXES.some((s) => lower === s || lower.endsWith(`_${s}`) || lower.endsWith(s))
}

/**
 * Describe a single path, a move, or a list of paths for the dialog. Fall back
 * to the tool name when the input has no recognized description.
 */
export function describeCall (toolName: string, input: Record<string, unknown>): string {
  const path = typeof input.path === 'string' ? input.path : undefined
  if (path) return `${toolName}: ${path}`

  const source = typeof input.source === 'string' ? input.source : undefined
  const destination = typeof input.destination === 'string' ? input.destination : undefined
  if (source && destination) return `${toolName}: ${source} -> ${destination}`

  const paths = Array.isArray(input.paths) ? input.paths.filter((p) => typeof p === 'string') : []
  if (paths.length > 0) return `${toolName}: ${paths.join(', ')}`

  return toolName
}

/** Maximum number of characters to display from the operation summary. */
const PROMPT_DETAIL_MAX = 800

/** Tell the user how many characters the dialog omits from a long summary. */
export function describeForPrompt (detail: string): string {
  if (detail.length <= PROMPT_DETAIL_MAX) return detail
  const hidden = detail.length - PROMPT_DETAIL_MAX
  return `${detail.slice(0, PROMPT_DETAIL_MAX)}\n\n[${hidden} more characters not shown]`
}

/** Result of requesting approval, including when no UI is available. */
export type ConfirmOutcome = 'approved' | 'rejected' | 'timeout' | 'no-ui'

/** Decision and confirmation outcome for a flagged call. */
export interface GateDecision {
  outcome: 'allowed' | 'blocked'
  confirmation: ConfirmOutcome
  /** Explanation returned to the model for blocked calls. */
  reason?: string
}

/** Allow a flagged call only if the user explicitly approves it. */
export function decide (toolName: string, outcome: ConfirmOutcome): GateDecision {
  if (outcome === 'approved') {
    return { outcome: 'allowed', confirmation: 'approved' }
  }
  const why = outcome === 'rejected'
    ? 'user rejected'
    : outcome === 'timeout'
      ? 'confirmation timed out (default deny)'
      : 'no interactive UI to confirm (default deny)'
  return { outcome: 'blocked', confirmation: outcome, reason: `${toolName} blocked: ${why}` }
}
