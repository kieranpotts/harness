/**
 * Asks before writes, edits, and calls that name sensitive files.
 *
 * Check both the tool name and its path arguments on every `tool_call`. Ask
 * once if either matches. The separate `command-gate` extension handles `bash`
 * command strings.
 */

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { basename } from 'node:path'
import { decide, describeCall, describeForPrompt, requiresConfirmation, type ConfirmOutcome } from './policy.ts'
import { findSensitiveArgument } from './sensitive-files.ts'

/** Block the call if the user does not respond in time. */
const CONFIRM_TIMEOUT_MS = 60_000

export default function (pi: ExtensionAPI): void {
  pi.on('tool_call', async (event, ctx) => {
    const input = event.input as Record<string, unknown>
    const sensitive = findSensitiveArgument(input)

    /* Calls that match neither rule can proceed without approval. */
    if (sensitive === undefined && !requiresConfirmation(event.toolName)) {
      return undefined
    }

    const detail = describeCall(event.toolName, input)
    const title = sensitive !== undefined
      ? `Allow ${event.toolName}? (touches sensitive file: ${basename(sensitive)})`
      : `Allow ${event.toolName}?`

    const outcome = await askUser(ctx, title, describeForPrompt(detail))
    const decision = decide(event.toolName, outcome)

    if (decision.outcome === 'blocked') {
      return { block: true, reason: decision.reason }
    }
    return undefined
  })
}

/** Report the outcome even if no interactive UI is available. */
async function askUser (
  ctx: { hasUI: boolean, ui: { confirm: (title: string, message: string, opts?: { timeout?: number }) => Promise<boolean> } },
  title: string,
  detail: string
): Promise<ConfirmOutcome> {
  if (!ctx.hasUI) return 'no-ui'
  try {
    const approved = await ctx.ui.confirm(
      title,
      `The agent wants to run:\n\n${detail}\n\nApprove this operation?`,
      { timeout: CONFIRM_TIMEOUT_MS }
    )
    return approved ? 'approved' : 'rejected'
  } catch {
    // Treat an interrupted dialog as a timeout.
    return 'timeout'
  }
}
