/**
 * Apply role settings when the user selects a role, or loads a skill that
 * suggests one.
 *
 * Pi checks the current model's credentials before `before_agent_start`, and
 * doesn't repeat the check after that hook. `setModel` checks the new model's
 * credentials itself. See `dist/core/agent-session.js`.
 *
 * Model and thinking changes last for the session, and don't change the
 * defaults for new ones. Clearing a role leaves these settings in place. Report
 * failures as warnings so the role prompt remains usable.
 *
 * Roles deliberately don't change the active tools. See ADR 0011.
 */

import type { ExtensionAPI, ExtensionContext } from '@earendil-works/pi-coding-agent'
import type { RoleSettings } from './frontmatter.ts'

/** Keep the stub small while checking method signatures against Pi's API. */
export type SettingsHost = Pick<ExtensionAPI, 'setModel' | 'setThinkingLevel'>

/** Only model lookup needs the session context. */
export type SettingsLookup = Pick<ExtensionContext, 'modelRegistry'>

/** Apply settings independently and return any warnings for the user. */
export async function applyRoleSettings (
  settings: RoleSettings,
  pi: SettingsHost,
  ctx: SettingsLookup
): Promise<string[]> {
  const problems: string[] = []

  // Switch models first. Pi adjusts the thinking level to the new model's
  // capabilities, which could overwrite a level applied before the switch.
  if (settings.provider !== undefined && settings.model !== undefined) {
    problems.push(...await applyModel(settings.provider, settings.model, pi, ctx))
  }

  if (settings.thinking !== undefined) {
    try {
      // Pi can silently limit the level. The setter doesn't report the final
      // value.
      pi.setThinkingLevel(settings.thinking)
    } catch (error) {
      problems.push(`could not set thinking level: ${message(error)}`)
    }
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
    // Pi returns `false` when the provider lacks credentials.
    const applied = await pi.setModel(model)
    return applied ? [] : [`no API key for ${provider}, so the model is unchanged`]
  } catch (error) {
    return [`could not switch to ${provider}/${modelId}: ${message(error)}`]
  }
}

/** An error's message, for reporting. */
function message (error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
