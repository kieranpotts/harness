/**
 * Build prompts with Pi's own code, as its extension runner does.
 *
 * Pi doesn't export its prompt builder. Import the file directly, so that an
 * upgrade that moves or changes it fails in the tests.
 */

import type { BuildSystemPromptOptions } from '@earendil-works/pi-coding-agent'
import {
  buildSystemPrompt,
  buildSystemPromptSections,
  normalizeBuildSystemPromptOptions,
} from '../../../node_modules/@earendil-works/pi-coding-agent/dist/core/system-prompt.js'
import type { PromptEvent } from '../../../src/extensions/role-switcher/prompt.ts'

export { buildSystemPrompt, buildSystemPromptSections }

/** The prompt fields of a `before_agent_start` event. */
export function promptEvent (options: BuildSystemPromptOptions): PromptEvent {
  const systemPromptOptions = normalizeBuildSystemPromptOptions(options)
  return {
    /* Pi renders the prompt again each time a handler reads it. */
    get systemPrompt () { return buildSystemPrompt(systemPromptOptions) },
    systemPromptOptions,
  }
}
