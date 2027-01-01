/*
 * Keep ESLint on v9 while neostandard 0.13.0 requires `eslint@^9.0.0`.
 * Check peer dependencies before upgrading to ESLint 10.
 */
import neostandard from 'neostandard'

/*
 * Enable TypeScript rules and Node.js globals for extensions and tests.
 */
export default neostandard({
  ts: true,
  env: ['node'],
})
