# Add Playwright as a dev dependency
Status: accepted
Context: browser checks of the portal need a tool that drives a real browser and saves screenshots.
Decision: add `playwright` to `devDependencies`. Screenshots go in `e2e/screenshots/`, which git ignores.
Consequences: installs include Playwright; browsers are downloaded separately with `pnpm exec playwright install`. Don't commit screenshots.
