/**
 * Discover Markdown roles by filename. A project role replaces the entire user
 * role of the same name. Missing or unreadable directories are common and
 * contribute no roles.
 */

import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'

/** The role name reserved for "no role, use Pi's own prompt". */
export const NO_ROLE = 'none'

/** Strip this suffix to get the role name. */
const ROLE_EXTENSION = '.md'

/**
 * Search user roles first, then project roles. Keep missing paths so the menu
 * can report where it looked.
 */
export function roleDirs (cwd: string, home: string): string[] {
  return [join(home, '.pi', 'roles'), join(cwd, '.pi', 'roles')]
}

/**
 * Map names to paths in alphabetical order. Later directories take precedence.
 */
export async function discoverRoles (dirs: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>()

  for (const dir of dirs) {
    for (const name of await listRoleFiles(dir)) {
      found.set(roleName(name), join(dir, name))
    }
  }

  /* Keep menu order independent of filesystem order. */
  return new Map([...found].sort(([a], [b]) => a.localeCompare(b)))
}

/** Return `undefined` if the role becomes unreadable after discovery. */
export async function readRole (path: string): Promise<string | undefined> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return undefined
  }
}

/** Search one directory level to avoid ambiguous names in subdirectories. */
async function listRoleFiles (dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    return entries
      .filter((entry) => !entry.isDirectory() && entry.name.endsWith(ROLE_EXTENSION))
      .map((entry) => entry.name)
  } catch {
    /* Treat a missing or unreadable directory as empty. */
    return []
  }
}

/** A role file's name, without its extension. */
function roleName (fileName: string): string {
  return basename(fileName, ROLE_EXTENSION)
}
