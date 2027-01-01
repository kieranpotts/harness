/**
 * Switches Pi's system prompt mid-session with the /role command.
 *
 * Save the selected name in the session. Apply settings only on explicit
 * selection, but reread the prompt body on each turn so edits take effect
 * immediately. See `settings.ts` for the timing constraints and `prompt.ts`
 * for the project context that must survive the switch.
 */

import type { ExtensionAPI, ExtensionCommandContext, ExtensionContext } from '@earendil-works/pi-coding-agent'
import { homedir } from 'node:os'
import { discoverRoles, NO_ROLE, readRole, roleDirs } from './roles.ts'
import { composeRolePrompt } from './prompt.ts'
import { parseRole, type RoleSettings } from './frontmatter.ts'
import { applyRoleSettings } from './settings.ts'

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

  /** Save the selection in memory and in the session. */
  const select = (role: string | undefined): void => {
    selected = role
    missingWarned = false
    pi.appendEntry<SelectionData>(SELECTION_ENTRY, { role: role ?? null })
  }

  /** Apply front-matter once so later manual changes take precedence. */
  const activate = async (
    name: string,
    path: string,
    ctx: ExtensionCommandContext
  ): Promise<void> => {
    select(name)

    const text = await readRole(path)
    if (text === undefined) {
      ctx.ui.notify(`Role: ${name}, but its file could not be read.`, 'warning')
      return
    }

    const { settings, problems } = parseRole(text)
    const applied = await applyRoleSettings(settings, pi, ctx)

    const summary = describeSettings(settings)
    ctx.ui.notify(`Role: ${name}${summary === '' ? '' : ` (${summary})`}`, 'info')

    /* Confirm the selection before reporting any settings that failed. */
    for (const problem of [...problems, ...applied]) {
      ctx.ui.notify(`Role "${name}": ${problem}`, 'warning')
    }
  }

  /*
   * `/role` — pick a role, by name or from a menu.
   *
   *   /role           discover and show the selector
   *   /role <name>    select directly, skipping the menu
   *   /role none      clear, reverting to Pi's default prompt
   */
  pi.registerCommand('role', {
    description: 'Switch the system prompt to a named role',
    /*
     * Completions have no session context. If the process and session
     * directories differ, suggestions may differ from the roles the handler
     * finds.
     */
    getArgumentCompletions: async (prefix) => {
      const roles = await discoverRoles(roleDirs(process.cwd(), homedir()))
      return [...roles.keys(), NO_ROLE]
        .filter((name) => name.startsWith(prefix))
        .map((name) => ({ value: name, label: name }))
    },
    handler: async (args, ctx) => {
      const requested = args.trim()

      /* Allow clearing a stale selection even if all role files are gone. */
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

      /* Dismissing the menu preserves the selection. */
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

  /* Restore only the incoming session's selection. */
  pi.on('session_start', async (_event, ctx) => {
    selected = lastSelection(ctx) ?? undefined
    missingWarned = false
  })

  /* Discard local state. The session entry survives shutdown. */
  pi.on('session_shutdown', async () => {
    selected = undefined
    missingWarned = false
  })

  /*
   * Read the active role on every turn. Returning `undefined` leaves Pi's base
   * prompt in effect if no role is selected or available.
   */
  pi.on('before_agent_start', async (event, ctx) => {
    if (selected === undefined) return undefined

    const roles = await discoverRoles(roleDirs(ctx.cwd, homedir()))
    const path = roles.get(selected)
    const text = path !== undefined ? await readRole(path) : undefined

    /* Use only the body. Selection already handled settings and warnings. */
    const body = text === undefined ? undefined : parseRole(text).body

    /*
     * Keep the selection so a temporary file change does not clear the role.
     */
    if (body === undefined || body.trim().length === 0) {
      if (!missingWarned) {
        missingWarned = true
        ctx.ui.notify(`Role "${selected}" is unavailable. Using Pi's default prompt.`, 'warning')
      }
      return undefined
    }

    missingWarned = false
    return { systemPrompt: composeRolePrompt(body, event.systemPromptOptions) }
  })
}

/**
 * Summarize the requested settings. Separate warnings report failures. Model
 * and thinking changes can affect future sessions.
 */
function describeSettings (settings: RoleSettings): string {
  const parts: string[] = []
  if (settings.provider !== undefined && settings.model !== undefined) {
    parts.push(`${settings.provider}/${settings.model}`)
  }
  if (settings.thinking !== undefined) {
    parts.push(`thinking: ${settings.thinking}`)
  }
  if (settings.tools !== undefined) {
    parts.push(settings.tools.length === 0 ? 'no tools' : `tools: ${settings.tools.join(', ')}`)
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

    /* Skip malformed entries from older or hand-edited sessions. */
  }

  return undefined
}
