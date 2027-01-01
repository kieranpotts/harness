/**
 * Rebuild Pi's system prompt around the role body.
 *
 * Pi replaces the entire prompt with the value returned by
 * `before_agent_start`. Returning only the role text would discard project
 * instructions, skills, and the working directory.
 *
 * Pi exports `BuildSystemPromptOptions` but keeps its prompt builder internal.
 * Mirror `buildSystemPromptSections` in `dist/core/system-prompt.js`, with the
 * role body as the preamble. Omit Pi's own documentation references. The tests
 * compare the result with Pi's builder, so they fail if an upgrade changes it.
 */

/*
 * Pi's loader resolves this runtime import even when the installed extension
 * has no local `node_modules`. See `getAliases()` and `VIRTUAL_MODULES` in
 * `dist/core/extensions/loader.js`. Verify resolution through Pi's loader.
 */
import { formatSkillsForPrompt, type BuildSystemPromptOptions } from '@earendil-works/pi-coding-agent'

/** Pi's own fallback when `selectedTools` is absent (`system-prompt.js`). */
const DEFAULT_TOOLS = ['read', 'bash', 'edit', 'write']

/** Tools that can load a skill file, in Pi's order of preference. */
const SKILL_READERS = ['read', 'bash'] as const

/** Combine the role body with the options Pi supplied for this turn. */
export function composeRolePrompt (roleText: string, options: BuildSystemPromptOptions): string {
  const { toolSnippets, appendSystemPrompt, model, cwd, contextFiles, skills } = options

  const selected = options.selectedTools ?? DEFAULT_TOOLS

  /* Hidden tools are reachable only through another tool. */
  const declared = selected.filter((name) => !options.hiddenTools?.includes(name))

  /* Keep Pi's section order. A custom section can replace a standard one. */
  const sections: Record<string, string> = {}

  /* As in Pi, list only tools with a description. */
  const visible = declared.filter((name) => Boolean(toolSnippets?.[name]))
  const toolsList = visible.length > 0
    ? visible.map((name) => `- ${name}: ${toolSnippets?.[name]}`).join('\n')
    : '(none)'
  sections.tools = `${toolsList}\n\nAdditional tools may be available.`

  sections.rules = buildRules(declared, options)

  if (appendSystemPrompt) sections.addendum = appendSystemPrompt

  /* Reuse the project instructions Pi already read. */
  if (contextFiles !== undefined && contextFiles.length > 0) {
    sections.project_context = [
      'Project-specific instructions and guidelines:',
      ...contextFiles.map(({ path, content }) => `<project_instructions path="${path}">\n${content}\n</project_instructions>`),
    ].join('\n\n')
  }

  /*
   * Use Pi's formatter and include skills only when the agent can read them.
   * Don't name a reader that is hidden from the model.
   */
  const reader = SKILL_READERS.find((name) => declared.includes(name)) ??
    (SKILL_READERS.some((name) => selected.includes(name)) ? 'indirect' : undefined)
  if (reader !== undefined && skills !== undefined && skills.length > 0) {
    const skillsText = formatSkillsForPrompt(skills, reader).trim()
    if (skillsText) sections.skills = skillsText
  }

  /* Some models reason less when the prompt doesn't name them. */
  if (model !== undefined) {
    const { id, name, provider } = model
    const details = name === id ? `provider: ${provider}` : `id: ${id}, provider: ${provider}`
    sections.model = `You are powered by the model ${name} (${details}).`
  }

  /*
   * Normalize Windows separators as Pi does. Omit a missing working directory
   * so it cannot interrupt the turn.
   */
  if (typeof cwd === 'string' && cwd.length > 0) sections.cwd = cwd.replace(/\\/g, '/')

  /* Keep sections added by extensions that ran before this one. */
  for (const [name, content] of Object.entries(options.sections ?? {})) {
    if (content) sections[name] = content
  }

  return [
    roleText.trim(),
    ...Object.entries(sections).map(([name, content]) => `<${name}>\n${content}\n</${name}>`),
  ].join('\n\n')
}

/** Keep the first occurrence of each rule in upstream order. */
function buildRules (tools: string[], options: BuildSystemPromptOptions): string {
  const rules = new Set<string>()
  const add = (rule: string): void => {
    const normalized = rule.trim()
    if (normalized.length > 0) rules.add(normalized)
  }

  /* Recommend a shell when none of the dedicated search tools is available. */
  if (!tools.includes('grep') && !tools.includes('find') && !tools.includes('ls')) {
    const hasBash = tools.includes('bash')
    const hasPowerShell = tools.includes('powershell')
    if (hasBash && hasPowerShell) {
      add('Use bash or PowerShell for file operations like listing, searching, and finding files')
    } else if (hasPowerShell) {
      add('Use PowerShell for file operations like listing, searching, and finding files')
    } else if (hasBash) {
      add('Use bash for file operations like ls, rg, find')
    }
  }

  for (const name of tools) {
    for (const rule of options.toolGuidelines?.[name] ?? []) add(rule)
  }
  for (const rule of options.promptGuidelines ?? []) add(rule)

  /* Add standard rules unless they appeared earlier. */
  add('Be concise in your responses')
  add('Show file paths clearly when working with files')

  return [...rules].map((rule) => `- ${rule}`).join('\n')
}
