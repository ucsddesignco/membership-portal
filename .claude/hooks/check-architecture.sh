#!/usr/bin/env bash
# Stop hook: once per set of changed watched files, ask the agent to check docs/architecture.md.

input=$(cat)
# Already continuing because of this hook, so let the agent stop
echo "$input" | grep -Eq '"stop_hook_active" *: *true' && exit 0

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
base=$(git merge-base origin/main HEAD 2>/dev/null) || exit 0
changed=$( { git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u)

echo "$changed" | grep -qx 'docs/architecture.md' && exit 0

# Keep in step with .github/workflows/decision-check.yml
watched='^(supabase/(migrations/|config\.toml)|package\.json|pnpm-workspace\.yaml|next\.config\.ts|src/app/(api|auth)/|src/lib/supabase)'
hits=$(echo "$changed" | grep -E "$watched") || exit 0

marker=$(git rev-parse --git-path architecture-reminder)
key=$( { git branch --show-current; echo "$hits"; } | git hash-object --stdin)
[ "$(cat "$marker" 2>/dev/null)" = "$key" ] && exit 0
echo "$key" > "$marker"

{
  echo "These watched files changed on this branch, but docs/architecture.md did not:"
  echo "$hits"
  echo "Check whether the doc is still accurate. Update it if not. If it is, say so and finish."
} >&2
exit 2
