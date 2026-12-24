#!/usr/bin/env bash
# Writes Matej's pinned to-do list from docs/roadmap.md: without the HTML comment, with a date line.
set -euo pipefail
out="${1:-/mnt/project-files/world-drive-todo.md}"
src="$(dirname "$0")/../docs/roadmap.md"
{
  printf '# World Drive to-do list\n\n> _Copy of docs/roadmap.md, updated %s Vienna time. [x] = done, [ ] = still to do._\n' "$(TZ=Europe/Vienna date '+%Y-%m-%d %H:%M')"
  sed -e '1d' -e '/^<!--/,/^-->/d' "$src" | cat -s
} > "$out"
