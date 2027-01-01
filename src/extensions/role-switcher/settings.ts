/**
 * Apply role settings when the user selects a role, before the next turn.
 *
 * Pi checks model credentials before `before_agent_start`. Changing models in
 * that hook would bypass the check. Changing tools there would rebuild the
 * base prompt after Pi had already passed the old tool list to the hook. See
 * `dist/core/agent-session.js`.
 *
 * Model and thinking changes last for the session, and don't change the
 * defaults for new ones. Clearing a role leaves these settings and the
 * session's tools in place. Report failures as warnings so the role prompt
 * remains usable.
 */

import type { ExtensionAPI, ExtensionContext } from '@earendil-works/pi-coding-agent'
import type { RoleSettings } from './frontmatter.ts'

/** Keep the stub small while checking method signatures against Pi's API. */
export type SettingsHost = Pick<ExtensionAPI, 'getAllTools' | 'setActiveTools' | 'setModel' | 'setThinkingLevel'>

/** Only model lookup needs the session context. */
export type SettingsLookup = Pick<ExtensionContext, 'modelRegistry'>

/** Apply settings independently and return any warnings for the user. */
export async function applyRoleSettings (
  settings: RoleSettings,
  pi: SettingsHost,
  ctx: SettingsLookup
): Promise<string[]> {
  const problems: string[] = []

  /*
   * Switch models first. Pi adjusts the thinking level to the new model's
   * capabilities, which could overwrite a level applied before the switch.
   */
  if (settings.provider !== undefined && settings.model !== undefined) {
    problems.push(...await applyModel(settings.provider, settings.model, pi, ctx))
  }

  if (settings.thinking !== undefined) {
    try {
      /*
       * Pi can silently limit the level. The setter doesn't report the final
       * value.
       */
      pi.setThinkingLevel(settings.thinking)
    } catch (error) {
      problems.push(`could not set thinking level: ${message(error)}`)
    }
  }

  if (settings.tools !== undefined) {
    problems.push(...applyTools(settings.tools, pi))
  }

  return problems
}

/** Resolve and switch the model, reporting why if it cannot be done. */
async function applyModel (
  provider: string,
  modelId: string,
  pi: SettingsHost,
  ctx: SettingsLookup
): Promise<string[]> {
  let model
  try {
    model = ctx.modelRegistry.find(provider, modelId)
  } catch (error) {
    return [`could not look up model ${provider}/${modelId}: ${message(error)}`]
  }

  if (model === undefined) {
    return [`model ${provider}/${modelId} is not in the registry, so the model is unchanged`]
  }

  try {
    /* Pi returns `false` when the provider lacks credentials. */
    const applied = await pi.setModel(model)
    return applied ? [] : [`no API key for ${provider}, so the model is unchanged`]
  } catch (error) {
    return [`could not switch to ${provider}/${modelId}: ${message(error)}`]
  }
}

/**
 * Validate names first because `setActiveTools` silently drops unknown and
 * hidden tools.
 */
function applyTools (requested: string[], pi: SettingsHost): string[] {
  /* Only an explicit empty list should disable all tools. */
  if (requested.length === 0) {
    try {
      pi.setActiveTools([])
      return []
    } catch (error) {
      return [`could not disable tools: ${message(error)}`]
    }
  }

  let known: string[]
  try {
    known = pi.getAllTools()
      .filter((tool) => tool.exposure !== 'hidden')
      .map((tool) => tool.name)
  } catch (error) {
    return [`could not read the tool registry: ${message(error)}`]
  }

  const valid = requested.filter((name) => known.includes(name))
  const unknown = requested.filter((name) => !known.includes(name))

  /*
   * A role may use names from another setup, such as `read` instead of
   * `mcp_read_file`. Preserve the current tools if no names match.
   */
  if (valid.length === 0) {
    return [`none of these tools exist here (${unknown.join(', ')}), so the tool set is unchanged`]
  }

  const problems = unknown.length > 0
    ? [`unknown tools ignored: ${unknown.join(', ')}`]
    : []

  try {
    pi.setActiveTools(valid)
  } catch (error) {
    problems.push(`could not set tools: ${message(error)}`)
  }
  return problems
}

/** An error's message, for reporting. */
function message (error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
