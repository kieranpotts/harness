/**
 * Identify sensitive filenames in structured tool inputs. The caller in
 * `index.ts` decides whether to prompt.
 *
 * Keep the patterns identical to those in `command-gate`. Each extension
 * installs independently, so it needs its own copy. Tests compare both copies.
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

/**
 * Check only fields commonly used for paths. A search pattern such as `*.key`
 * doesn't imply a request to open a key file.
 */
const PATH_KEYS = ['path', 'paths', 'source', 'destination', 'file', 'files', 'filepath', 'target']

/** Check the basename only. Directory names and file contents are ignored. */
export function isSensitiveFile (candidate: string): boolean {
  const name = basename(candidate)
  return SENSITIVE_PATTERNS.some((re) => re.test(name))
}

/** Collect strings and array elements from the recognized path fields. */
export function pathArguments (input: Record<string, unknown>): string[] {
  const found: string[] = []

  for (const key of PATH_KEYS) {
    const value = input[key]
    if (typeof value === 'string') found.push(value)
    else if (Array.isArray(value)) {
      for (const item of value) if (typeof item === 'string') found.push(item)
    }
  }

  return found
}

/** Return the first sensitive path so the dialog can name the file. */
export function findSensitiveArgument (input: Record<string, unknown>): string | undefined {
  return pathArguments(input).find(isSensitiveFile)
}
