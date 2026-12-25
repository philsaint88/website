import next from 'eslint-config-next'
import prettier from 'eslint-config-prettier'

export default [
  ...next,
  // Turn off ESLint rules that conflict with Prettier; Prettier owns formatting.
  prettier,
  {
    ignores: [
      'node_modules',
      '.next',
      'e2e',
      'coverage',
      'playwright-report',
      'test-results',
      'work'
    ]
  }
]
