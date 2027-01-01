/**
 * Replaces the default "Working..." status with random messages.
 */

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { randomMessage } from './messages.ts'

export default function (pi: ExtensionAPI) {
  let currentMessage: string | undefined

  /** Choose the first message when the agent starts. */
  pi.on('agent_start', async (_event, ctx) => {
    currentMessage = randomMessage()
    ctx.ui.setWorkingMessage(currentMessage)
  })

  /** Restore the default status when the agent finishes. */
  pi.on('agent_end', async (_event, ctx) => {
    ctx.ui.setWorkingMessage()
    currentMessage = undefined
  })

  /** Give each tool call a chance to change the message. */
  pi.on('tool_execution_start', async (_event, ctx) => {
    if (currentMessage && Math.random() > 0.5) {
      currentMessage = randomMessage()
      ctx.ui.setWorkingMessage(currentMessage)
    }
  })
}
