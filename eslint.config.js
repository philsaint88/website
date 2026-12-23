import next from 'eslint-config-next'

export default [
  ...next,
  {
    ignores: [
      'node_modules',
      '.next',
      'e2e',
      'coverage',
      'playwright-report',
      'test-results'
    ]
  }
]
