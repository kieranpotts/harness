/**
 * Run one program per `bash` call after checking the command in `policy.ts`.
 *
 * Use `execFile` with the shell disabled to preserve the arguments the policy
 * checked. Delegating to Pi's built-in shell would expand literal arguments.
 */

import type { ExtensionAPI, ExtensionContext } from '@earendil-works/pi-coding-agent'
import { execFile } from 'node:child_process'
import { basename } from 'node:path'
import { describeForPrompt, vetCommand, type CommandPolicy } from './policy.ts'
import { fail, ok, type BashResult } from './tool-result.ts'

/** Default timeout unless the caller supplies one. */
const COMMAND_TIMEOUT_MS = 30_000
/** Limit buffered output separately for stdout and stderr. */
const MAX_BUFFER = 1024 * 1024
/** Deny the command if the user does not respond in time. */
const CONFIRM_TIMEOUT_MS = 60_000

/** Resolve the policy for the current session context. */
export type PolicyResolver = (ctx: ExtensionContext) => CommandPolicy

/**
 * Register a replacement `bash` tool. Resolve the policy for each call so path
 * checks follow changes to the session's working directory.
 *
 * Omit `renderCall` and `renderResult` to inherit Pi's built-in renderers.
 */
export function registerBashTool (pi: ExtensionAPI, resolvePolicy: PolicyResolver): void {
  pi.registerTool({
    name: 'bash',
    label: 'bash',
    description:
      'Run a single program with literal arguments. ' +
      'No shell is invoked: pipes, redirection, substitution, globs, and command chaining are rejected, ' +
      'so run one program per call rather than combining them. ' +
      'Common read-only inspection tools run directly; anything else asks the user first, and may be declined.',
    // Pi types parameters as a TypeBox schema. Keep the cast local to the
    // plain JSON Schema so the extension needs no direct TypeBox dependency.
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'The command to run.' },
        timeout: { type: 'number', description: 'Optional timeout in milliseconds.' },
      },
      required: ['command'],
    } as never,
    execute: (async (
      _id: string,
      params: { command: string, timeout?: number },
      signal: AbortSignal | undefined,
      _onUpdate: unknown,
      ctx: ExtensionContext
    ): Promise<BashResult> => {
      const policy = resolvePolicy(ctx)
      const verdict = vetCommand(params.command, policy)

      if (verdict.action === 'deny') {
        return fail(`Denied: ${verdict.reason}`)
      }

      if (verdict.action === 'confirm') {
        const approved = await askUser(ctx, verdict, params.command)
        if (!approved.allowed) {
          return fail(`Denied: ${verdict.reason} — ${approved.why}`)
        }
      }

      try {
        const output = await runProgram(
          verdict.program,
          verdict.args,
          policy.cwd,
          params.timeout ?? COMMAND_TIMEOUT_MS,
          signal
        )
        return ok(output)
      } catch (err) {
        return fail(`Command failed: ${err instanceof Error ? err.message : String(err)}`)
      }
    }) as never,
  })
}

/** Whether the operator approved, and if not, why the command was refused. */
interface Approval { allowed: boolean, why: string }

/**
 * Require explicit approval. Highlight a sensitive filename in the title even
 * when the program itself is also unlisted.
 */
async function askUser (
  ctx: ExtensionContext,
  verdict: { program: string, sensitive?: string },
  command: string
): Promise<Approval> {
  if (!ctx.hasUI) {
    return { allowed: false, why: 'no interactive UI to confirm (default deny)' }
  }
  const title = verdict.sensitive !== undefined
    ? `Allow \`${verdict.program}\`? (touches sensitive file: ${basename(verdict.sensitive)})`
    : `Allow \`${verdict.program}\`? (not on the command allow-list)`
  try {
    const approved = await ctx.ui.confirm(
      title,
      `The agent wants to run:\n\n${describeForPrompt(command)}\n\nApprove this command?`,
      { timeout: CONFIRM_TIMEOUT_MS }
    )
    return approved
      ? { allowed: true, why: 'approved' }
      : { allowed: false, why: 'user rejected' }
  } catch {
    // Treat an interrupted dialog as a timeout.
    return { allowed: false, why: 'confirmation timed out (default deny)' }
  }
}

/**
 * Run the checked arguments directly and return stdout followed by stderr.
 */
function runProgram (
  program: string,
  args: string[],
  cwd: string,
  timeout: number,
  signal: AbortSignal | undefined
): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      program,
      args,
      { cwd, timeout, maxBuffer: MAX_BUFFER, shell: false, signal },
      (err, stdout, stderr) => {
        const combined = `${stdout ?? ''}${stderr ?? ''}`
        if (err) {
          // Prefer the program's diagnostics to a generic execution error.
          reject(new Error(combined.trim() === '' ? err.message : combined))
          return
        }
        resolve(combined)
      }
    )
  })
}
