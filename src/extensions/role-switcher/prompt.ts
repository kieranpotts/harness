/**
 * Put the role body at the head of Pi's system prompt.
 *
 * Edit the structured options that Pi passes to `before_agent_start`, and let
 * Pi build the prompt. Pi adds the project instructions, skills, model, and
 * working directory, and any sections from extensions that run later. See
 * ADR 0010.
 */

import type { BeforeAgentStartEvent, ContextWithSystemEvent } from '@earendil-works/pi-coding-agent'

/**
 * Sections of Pi's default prompt that it leaves out of a custom prompt, but
 * which a role still needs. Pi's documentation references are left out, too.
 */
const KEPT_SECTIONS = ['tools', 'rules'] as const

/** Pi's prompt options, and the prompt they currently produce. */
export type PromptEvent = Pick<BeforeAgentStartEvent, 'systemPrompt' | 'systemPromptOptions'>

/** The full transcript that Pi is about to send, including system messages. */
export type Transcript = ContextWithSystemEvent['messages']

/** Replace Pi's identity with the role for this turn. */
export function applyRolePrompt (roleText: string, event: PromptEvent): void {
  const options = event.systemPromptOptions

  // A prompt forced by another extension would hide the role. Clear it, along
  // with any custom prompt from `SYSTEM.md`, so Pi renders its default prompt.
  // `systemPrompt` reflects each change to the options.
  options.forceSystemPrompt = undefined
  options.customPrompt = undefined
  const defaultPrompt = event.systemPrompt

  options.customPrompt = roleText.trim()
  for (const name of KEPT_SECTIONS) {
    const content = readSection(defaultPrompt, name)
    if (content !== undefined) options.sections[name] = content
  }
}

/**
 * Replace the identity in a transcript, for a role that starts partway through
 * a run. Pi fixes its prompt options when a run starts, so the options can't be
 * edited until the next one.
 *
 * Other sections stay as they are. If the run started with a custom prompt from
 * `SYSTEM.md`, it has no `tools` or `rules` until the next run adds them.
 */
export function applyRoleToTranscript (roleText: string, messages: Transcript): Transcript {
  return messages.flatMap((message, index) => {
    if (message.role !== 'system' || message.sections === undefined) return [message]

    // Later system messages patch the sections of the first. Drop any earlier
    // role from them, or it would override this one.
    const { preamble, docs, ...sections } = message.sections
    if (index === 0) {
      return [{ ...message, sections: { preamble: roleText.trim(), ...sections } }]
    }

    const isEmpty = Object.keys(sections).length === 0 && message.content.length === 0 &&
      message.toolsAdded === undefined && message.toolsRemoved === undefined
    return isEmpty ? [] : [{ ...message, sections }]
  })
}

/** The content of a tagged section, or `undefined` if the prompt has none. */
function readSection (prompt: string, name: string): string | undefined {
  const open = `<${name}>\n`
  const start = prompt.indexOf(open)
  if (start === -1) return undefined

  const end = prompt.indexOf(`\n</${name}>`, start)
  return end === -1 ? undefined : prompt.slice(start + open.length, end)
}
