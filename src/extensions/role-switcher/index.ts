/**
 * Switches Pi's system prompt mid-session with the /role command, or to suit the skill in use.
 *
 * Save the selected name in the session. Apply settings only when the role is
 * selected, but reread the prompt body on each turn so edits take effect
 * immediately. See `settings.ts` for the timing constraints, `prompt.ts` for
 * how the role is combined with the rest of Pi's prompt, and `skills.ts` for
 * how skills suggest roles.
 */

import type { ExtensionAPI, ExtensionContext } from '@earendil-works/pi-coding-agent'
import { homedir } from 'node:os'
import { discoverRoles, NO_ROLE, readRole, roleDirs } from './roles.ts'
import { applyRolePrompt, applyRoleToTranscript } from './prompt.ts'
import { parseRole, type RoleSettings } from './frontmatter.ts'
import { applyRoleSettings } from './settings.ts'
import { parseSkillRole, registeredSkills, skillInPrompt, skillsReadInTurn, type Skill } from './skills.ts'

/** Session entry type used to restore the selection on resume. */
const SELECTION_ENTRY = 'role-selection'

/** Distinguish the menu action from a file named `none.md`. */
const NO_ROLE_LABEL = '— none — (Pi\'s default prompt)'

/**
 * An explicit clear stores `null`. A session with no selection has no entry.
 */
interface SelectionData {
  role: string | null
}

export default function (pi: ExtensionAPI): void {
  /** The active role, or `undefined` for Pi's own prompt. */
  let selected: string | undefined

  /** Warn once until the role file becomes available again. */
  let missingWarned = false

  /** The prompt of a role that started partway through the current run. */
  let midRunBody: string | undefined

  /** The prompt that started the current run, until Pi announces it. */
  let startingPrompt: string | undefined

  /** Save the selection in memory and in the session. */
  const select = (role: string | undefined): void => {
    selected = role
    missingWarned = false
    pi.appendEntry<SelectionData>(SELECTION_ENTRY, { role: role ?? null })
  }

  /** Forget everything that belongs to one session. */
  const reset = (): void => {
    selected = undefined
    missingWarned = false
    midRunBody = undefined
    startingPrompt = undefined
  }

  /**
   * Apply front-matter once so later manual changes take precedence. Return the
   * role's prompt, or `undefined` if it can't be read.
   */
  const activate = async (
    name: string,
    path: string,
    ctx: ExtensionContext,
    skill?: Skill
  ): Promise<string | undefined> => {
    select(name)

    const text = await readRole(path)
    if (text === undefined) {
      ctx.ui.notify(`Role: ${name}, but its file could not be read.`, 'warning')
      return undefined
    }

    const { settings, body, problems } = parseRole(text)
    const applied = await applyRoleSettings(settings, pi, ctx)

    const source = skill === undefined ? '' : `, for the "${skill.name}" skill`
    const summary = describeSettings(settings)
    ctx.ui.notify(`Role: ${name}${source}${summary === '' ? '' : ` (${summary})`}`, 'info')

    // Confirm the selection before reporting any settings that failed.
    for (const problem of [...problems, ...applied]) {
      ctx.ui.notify(`Role "${name}": ${problem}`, 'warning')
    }

    return body
  }

  /**
   * Switch to the role that a skill suggests. Return `false` if it suggests
   * none. If the role is already active, leave its settings alone, because the
   * user may have changed them since.
   */
  const followSkill = async (skill: Skill, ctx: ExtensionContext, midRun: boolean): Promise<boolean> => {
    const text = await readRole(skill.path)
    const name = text === undefined ? undefined : parseSkillRole(text)
    if (name === undefined) return false
    if (name === selected) return true

    const roles = await discoverRoles(roleDirs(ctx.cwd, homedir()))
    const path = roles.get(name)
    if (path === undefined) {
      ctx.ui.notify(`The "${skill.name}" skill suggests an unknown role: ${name}. The role is unchanged.`, 'warning')
      return true
    }

    const body = await activate(name, path, ctx, skill)
    if (midRun && body !== undefined && body.trim().length > 0) midRunBody = body
    return true
  }

  // `/role` — pick a role, by name or from a menu.
  //
  //   /role           discover and show the selector
  //   /role <name>    select directly, skipping the menu
  //   /role none      clear, reverting to Pi's default prompt
  pi.registerCommand('role', {
    description: 'Switch the system prompt to a named role',
    // Completions have no session context. If the process and session
    // directories differ, suggestions may differ from the roles the handler
    // finds.
    getArgumentCompletions: async (prefix) => {
      const roles = await discoverRoles(roleDirs(process.cwd(), homedir()))
      return [...roles.keys(), NO_ROLE]
        .filter((name) => name.startsWith(prefix))
        .map((name) => ({ value: name, label: name }))
    },
    handler: async (args, ctx) => {
      const requested = args.trim()

      // Allow clearing a stale selection even if all role files are gone.
      if (requested === NO_ROLE) {
        select(undefined)
        ctx.ui.notify('Role cleared. Using Pi\'s default prompt.', 'info')
        return
      }

      const dirs = roleDirs(ctx.cwd, homedir())
      const roles = await discoverRoles(dirs)

      if (roles.size === 0) {
        ctx.ui.notify(`No roles found. Searched:\n${dirs.map((d) => `  ${d}`).join('\n')}`, 'warning')
        return
      }

      if (requested.length > 0) {
        const path = roles.get(requested)
        if (path === undefined) {
          ctx.ui.notify(`Unknown role: ${requested}. Available: ${[...roles.keys()].join(', ')}`, 'error')
          return
        }
        await activate(requested, path, ctx)
        return
      }

      if (!ctx.hasUI) {
        ctx.ui.notify('No interactive UI for the role menu. Use /role <name>.', 'error')
        return
      }

      const chosen = await ctx.ui.select('Pick a role:', [NO_ROLE_LABEL, ...roles.keys()])

      // Dismissing the menu preserves the selection.
      if (chosen === undefined) return

      if (chosen === NO_ROLE_LABEL) {
        select(undefined)
        ctx.ui.notify('Role cleared. Using Pi\'s default prompt.', 'info')
        return
      }

      const path = roles.get(chosen)
      if (path === undefined) return
      await activate(chosen, path, ctx)
    },
  })

  // Restore only the incoming session's selection.
  pi.on('session_start', async (_event, ctx) => {
    reset()
    selected = lastSelection(ctx) ?? undefined
  })

  // Discard local state. The session entry survives shutdown.
  pi.on('session_shutdown', async () => {
    reset()
  })

  // Read the active role on every turn. Pi passes fresh options each time, so
  // its base prompt applies if no role is selected or available.
  pi.on('before_agent_start', async (event, ctx) => {
    // From here on, the role is part of Pi's own prompt.
    midRunBody = undefined
    startingPrompt = event.messageType === 'user' ? event.prompt : undefined

    // Pi has already expanded `/skill:name` commands.
    const skill = startingPrompt === undefined ? undefined : skillInPrompt(startingPrompt, registeredSkills(pi))
    if (skill !== undefined) await followSkill(skill, ctx, false)

    if (selected === undefined) return

    const roles = await discoverRoles(roleDirs(ctx.cwd, homedir()))
    const path = roles.get(selected)
    const text = path !== undefined ? await readRole(path) : undefined

    // Use only the body. Selection already handled settings and warnings.
    const body = text === undefined ? undefined : parseRole(text).body

    // Keep the selection so a temporary file change does not clear the role.
    if (body === undefined || body.trim().length === 0) {
      if (!missingWarned) {
        missingWarned = true
        ctx.ui.notify(`Role "${selected}" is unavailable. Using Pi's default prompt.`, 'warning')
      }
      return
    }

    missingWarned = false
    applyRolePrompt(body, event)
  })

  // Follow `/skill:name` commands that were queued while the agent was busy. Pi
  // delivers them without another `before_agent_start`.
  pi.on('message_start', async (event, ctx) => {
    if (event.message.role !== 'user') return
    const text = messageText(event.message.content)

    // `before_agent_start` has already handled the message that starts a run.
    const isStart = text === startingPrompt
    startingPrompt = undefined
    if (isStart) return

    const skill = skillInPrompt(text, registeredSkills(pi))
    if (skill !== undefined) await followSkill(skill, ctx, true)
  })

  // Follow skills that the model loads itself. Pi runs this hook before it
  // picks the model for the next request. See `dist/core/agent-session.js`.
  pi.on('turn_end', async (event, ctx) => {
    const loaded = skillsReadInTurn(event, registeredSkills(pi), { cwd: ctx.cwd, home: homedir() })

    // Only one role can be active, so the last skill to suggest one wins.
    for (const skill of loaded.reverse()) {
      if (await followSkill(skill, ctx, true)) return
    }
  })

  // Apply a role that started mid-run to the rest of the run's requests.
  pi.on('context_with_system', async (event) => {
    if (midRunBody === undefined) return
    return { messages: applyRoleToTranscript(midRunBody, event.messages) }
  })
}

/** The text of a user message, without its images. */
function messageText (content: string | Array<{ type: string, text?: string }>): string {
  if (typeof content === 'string') return content
  return content.map((part) => part.type === 'text' ? part.text ?? '' : '').join('')
}

/**
 * Summarize the requested settings. Separate warnings report failures.
 */
function describeSettings (settings: RoleSettings): string {
  const parts: string[] = []
  if (settings.provider !== undefined && settings.model !== undefined) {
    parts.push(`${settings.provider}/${settings.model}`)
  }
  if (settings.thinking !== undefined) {
    parts.push(`thinking: ${settings.thinking}`)
  }
  return parts.join('; ')
}

/**
 * Find the latest valid selection. Return `null` for an explicit clear or
 * `undefined` if no valid entry exists.
 */
function lastSelection (ctx: ExtensionContext): string | null | undefined {
  let entries
  try {
    entries = ctx.sessionManager.getEntries()
  } catch {
    return undefined
  }

  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i]
    if (entry?.type !== 'custom' || entry.customType !== SELECTION_ENTRY) continue

    const role = (entry.data as SelectionData | undefined)?.role
    if (typeof role === 'string' && role.length > 0) return role
    if (role === null) return null

    // Skip malformed entries from older or hand-edited sessions.
  }

  return undefined
}
