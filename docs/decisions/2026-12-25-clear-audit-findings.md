# Update dependencies to clear pnpm audit
Status: proposed
Context: `pnpm audit` reports known vulnerabilities in dependencies other than `next`.
Decision: Run `pnpm update`, staying within the existing version ranges. No major version changes.
Consequences: The lockfile is refreshed and the minimum versions in `package.json` go up. Open branches need their lockfiles rebuilt.
