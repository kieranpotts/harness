/**
 * Rebuild Pi's system prompt around the role body.
 *
 * Pi replaces the entire prompt with the value returned by
 * `before_agent_start`. Returning only the role text would discard project
 * instructions, skills, and the working directory.
 *
 * Pi exports `BuildSystemPromptOptions` but keeps `buildSystemPrompt`
 * internal. Mirror the `customPrompt` branch in `dist/core/system-prompt.js`,
 * adding the tool list and guidelines. Omit Pi's own documentation references.
 * Compare section order and wording with upstream when upgrading Pi.
 */

/*
 * Pi's loader resolves this runtime import even when the installed extension
 * has no local `node_modules`. See `getAliases()` and `VIRTUAL_MODULES` in
 * `dist/core/extensions/loader.js`. Verify resolution through Pi's loader.
 */
import { formatSkillsForPrompt, type BuildSystemPromptOptions } from '@earendil-works/pi-coding-agent'

/** Pi's own fallback when `selectedTools` is absent (`system-prompt.js`). */
const DEFAULT_TOOLS = ['read', 'bash', 'edit', 'write']

/** Combine the role body with the options Pi supplied for this turn. */
export function composeRolePrompt (roleText: string, options: BuildSystemPromptOptions): string {
  const { selectedTools, toolSnippets, promptGuidelines, appendSystemPrompt, cwd, contextFiles, skills } = options

  const tools = selectedTools ?? DEFAULT_TOOLS

  let prompt = roleText.trim()

  /* As in Pi, list only tools with a description. */
  const visibleTools = tools.filter((name) => Boolean(toolSnippets?.[name]))
  const toolsList = visibleTools.length > 0
    ? visibleTools.map((name) => `- ${name}: ${toolSnippets?.[name]}`).join('\n')
    : '(none)'

  prompt += `

Available tools:
${toolsList}

In addition to the tools above, you may have access to other custom tools depending on the project.

Guidelines:
${buildGuidelines(tools, promptGuidelines)}`

  if (appendSystemPrompt) {
    prompt += `\n\n${appendSystemPrompt}`
  }

  /* Reuse the project instructions Pi already read. */
  if (contextFiles !== undefined && contextFiles.length > 0) {
    prompt += '\n\n<project_context>\n\n'
    prompt += 'Project-specific instructions and guidelines:\n\n'
    for (const { path: filePath, content } of contextFiles) {
      prompt += `<project_instructions path="${filePath}">\n${content}\n</project_instructions>\n\n`
    }
    prompt += '</project_context>\n'
  }

  /*
   * Use Pi's formatter and include skills only when the agent can read them.
   */
  const hasRead = selectedTools === undefined || selectedTools.includes('read')
  if (hasRead && skills !== undefined && skills.length > 0) {
    prompt += formatSkillsForPrompt(skills)
  }

  /*
   * Normalize Windows separators as Pi does. Omit a missing working directory
   * so it cannot interrupt the turn.
   */
  if (typeof cwd === 'string' && cwd.length > 0) {
    prompt += `\nCurrent working directory: ${cwd.replace(/\\/g, '/')}`
  }

  return prompt
}

/** Keep the first occurrence of each guideline in upstream order. */
function buildGuidelines (tools: string[], promptGuidelines: string[] | undefined): string {
  const seen = new Set<string>()
  const guidelines: string[] = []
  const add = (guideline: string): void => {
    if (seen.has(guideline)) return
    seen.add(guideline)
    guidelines.push(guideline)
  }

  /* Recommend bash when none of the dedicated search tools is available. */
  const hasBash = tools.includes('bash')
  if (hasBash && !tools.includes('grep') && !tools.includes('find') && !tools.includes('ls')) {
    add('Use bash for file operations like ls, rg, find')
  }

  for (const guideline of promptGuidelines ?? []) {
    const normalized = guideline.trim()
    if (normalized.length > 0) {
      add(normalized)
    }
  }

  /* Add standard guidelines unless they appeared earlier. */
  add('Be concise in your responses')
  add('Show file paths clearly when working with files')

  return guidelines.map((g) => `- ${g}`).join('\n')
}
