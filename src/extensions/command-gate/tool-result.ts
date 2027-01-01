/**
 * Build results for Pi's inherited `bash` renderer. This runner buffers output
 * and omits the optional `details` metadata that Pi supplies for truncated
 * output.
 */

import type { BashToolDetails } from '@earendil-works/pi-coding-agent'

/** The result shape Pi expects from the `bash` tool. */
export interface BashResult {
  content: Array<{ type: 'text', text: string }>
  isError: boolean
  details?: BashToolDetails
}

/** Report a denial or execution failure to the model. */
export function fail (message: string): BashResult {
  return { content: [{ type: 'text', text: message }], isError: true }
}

/** A successful tool result. */
export function ok (text: string): BashResult {
  return { content: [{ type: 'text', text }], isError: false }
}
