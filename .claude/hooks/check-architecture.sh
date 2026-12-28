#!/usr/bin/env bash
# Stop hook: once per set of changed files, ask the agent to check docs/architecture.md
# (watched files) and docs/screens.md (screen files).

input=$(cat)
# Already continuing because of this hook, so let the agent stop
echo "$input" | grep -Eq '"stop_hook_active" *: *true' && exit 0

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
base=$(git merge-base origin/main HEAD 2>/dev/null) || exit 0
changed=$( { git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u)

# remind <marker> <doc> <files> <label>: print a reminder unless this set of files already got one
reminded=0
remind() {
  local marker key
  marker=$(git rev-parse --git-path "$1")
  key=$( { git branch --show-current; echo "$3"; } | git hash-object --stdin)
  [ "$(cat "$marker" 2>/dev/null)" = "$key" ] && return
  echo "$key" > "$marker"
  reminded=1
  {
    echo "These $4 files changed on this branch, but $2 did not:"
    echo "$3"
    echo "Check whether the doc is still accurate. Update it if not. If it is, say so and finish."
  } >&2
}

# Keep both patterns in step with .github/workflows/decision-check.yml
watched='^(supabase/(migrations/|config\.toml)|package\.json|pnpm-workspace\.yaml|next\.config\.ts|src/app/(api|auth)/|src/lib/supabase)'
screens='^src/app/(.*/)?(page\.tsx|layout\.tsx|portalPages\.ts|PortalShell\.tsx|Header\.tsx)$'

if ! echo "$changed" | grep -qx 'docs/architecture.md'; then
  hits=$(echo "$changed" | grep -E "$watched") && remind architecture-reminder docs/architecture.md "$hits" watched
fi
if ! echo "$changed" | grep -qx 'docs/screens.md'; then
  hits=$(echo "$changed" | grep -E "$screens") && remind screens-reminder docs/screens.md "$hits" screen
fi

[ "$reminded" = 1 ] && exit 2
exit 0
