#!/usr/bin/env bash
# Fails unless HEAD contains the commit that GitHub Pages serves now. Needs full history, gh and GITHUB_REPOSITORY.
set -euo pipefail
live=''; before=0
# outside the loop, so a failed request stops the script here
rows=$(gh api "repos/$GITHUB_REPOSITORY/deployments?environment=github-pages&per_page=30" --jq '.[] | [.id, .sha, .ref] | @tsv')
while IFS=$'\t' read -r id sha ref; do
  [ -n "$id" ] || continue
  # a replaced deployment turns "inactive", a failed one never had "success": newest one that is still "success" is live
  state=$(gh api "repos/$GITHUB_REPOSITORY/deployments/$id/statuses?per_page=1" --jq '.[0].state // "none"')
  if [ "$state" = success ] || [ "$state" = inactive ]; then before=1; fi
  if [ "$state" = success ]; then live=$sha; branch=$ref; break; fi
done <<< "$rows"
# a repository that never had a version online has nothing to protect
if [ $before = 0 ] && [ "$(grep -c . <<< "$rows")" -lt 30 ]; then echo "OK: first deployment of this repository."; exit 0; fi
if [ -z "$live" ]; then echo "::error::Could not find out which commit is live, so nothing was published. Re-run, or run by hand with allow_rollback."; exit 1; fi
git cat-file -e "$live^{commit}" 2>/dev/null || git fetch -q origin "$live"
if git merge-base --is-ancestor "$live" HEAD; then
  echo "OK: this commit contains the live version ${live::7} ($branch)."
else
  echo "::error title=Deploy refused::This would remove work that is live now. Merge ${live::7} first (git fetch origin $branch && git merge ${live}), then push again. To go back on purpose: Run workflow with allow_rollback."
  exit 1
fi
