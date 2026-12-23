#!/bin/bash
# Puts the current code online: tests, live database changes, upload, and a check of the live site.
# Stops at the first problem. Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Commit your changes first, so the live site always matches a commit."
  exit 1
fi

npx tsc --noEmit
npm run lint
npm test
npm run build
npm run check
# Before the upload: new code may need the new tables, and old code ignores them.
node --env-file=.prod.vars scripts/migrate.mjs
npm run deploy
npm run check -- --live
echo "Live: $(git rev-parse --short HEAD)"
