/**
 * Match sensitive filenames in command tokens. A match triggers a confirmation
 * request in `policy.ts`.
 *
 * Keep the patterns identical to those in `tool-gate` and Genie's
 * `secret-sentry`. Each extension installs independently, so it needs its own
 * copy. Tests compare the two copies in this repository.
 */

import { basename } from 'node:path'

/**
 * Match basenames case-insensitively, including `.env.local` and `id_rsa.pub`.
 */
const SENSITIVE_PATTERNS: RegExp[] = [
  /^\.env(\..+)?$/i, // .env, .env.local, .env.production
  /^\.netrc$/i,
  /^\.npmrc$/i,
  /^\.pgpass$/i,
  /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
  /^.*\.pem$/i,
  /^.*\.key$/i,
  /^.*\.p12$/i,
  /^.*\.pfx$/i,
  /^credentials$/i,
  /^\.git-credentials$/i,
]

/** Check the basename only. Directory names and file contents are ignored. */
export function isSensitiveFile (candidate: string): boolean {
  const name = basename(candidate)
  return SENSITIVE_PATTERNS.some((re) => re.test(name))
}

/**
 * Return the first match for the dialog. Unlike structured tool arguments,
 * tokens don't distinguish paths from patterns, so even `find . -name '*.pem'`
 * prompts.
 */
export function sensitiveToken (tokens: readonly string[]): string | undefined {
  return tokens.find(isSensitiveFile)
}
