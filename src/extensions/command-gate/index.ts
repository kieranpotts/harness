/**
 * Checks commands and runs them without a shell in Pi's bash tool.
 *
 * `tool-gate` checks structured path arguments. This extension checks the
 * command string itself. Read the environment at startup and resolve the
 * working directory for each call.
 */

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent'
import { buildPolicy } from './policy.ts'
import { registerBashTool } from './register-bash.ts'

/**
 * Additional program names, separated by commas. An empty value clears the
 * defaults. An unset variable keeps `git` and `make`.
 */
const ALLOWLIST_ENV = 'COMMAND_GATE_ALLOWLIST'
/**
 * Comma-separated directory paths to block. Use `none` to disable fencing.
 */
const FENCE_ENV = 'COMMAND_GATE_FENCE'
/** Working directory override. Defaults to the session's own cwd. */
const CWD_ENV = 'COMMAND_GATE_CWD'

export default function (pi: ExtensionAPI): void {
  const envAllowlist = process.env[ALLOWLIST_ENV]
  const envFence = process.env[FENCE_ENV]
  const envCwd = process.env[CWD_ENV]

  /*
   * Use the session's current directory for both path checks and execution
   * unless the user supplied an override.
   */
  registerBashTool(pi, (ctx) => buildPolicy(
    envAllowlist,
    envFence,
    envCwd && envCwd.trim() !== '' ? envCwd : ctx.cwd
  ))
}
