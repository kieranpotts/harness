import neostandard from 'neostandard'

/*
 * Enable TypeScript rules and Node.js globals for extensions and tests.
 */
export default neostandard({
  ts: true,
  env: ['node'],
})
