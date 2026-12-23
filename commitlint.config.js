/**
 * Conventional Commits enforcement. Runs on `commit-msg` via husky so every
 * commit's subject line is machine-readable (feat/fix/docs/chore/...).
 * See https://www.conventionalcommits.org for the specification.
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Keep the subject readable in `git log --oneline`.
    'header-max-length': [2, 'always', 100]
  }
}
