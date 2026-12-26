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

# The checks with accounts: who may see and change what. They use a local server and the test database.
if curl -s -o /dev/null http://localhost:8799; then
  echo "Something already runs on port 8799. Stop it first."
  exit 1
fi
STATIC_EXPORT=1 npx next build
npx wrangler@4.175.0 dev --port 8799 > /dev/null 2>&1 &
server=$!
trap 'kill $server 2> /dev/null || true' EXIT
curl -s -o /dev/null --retry 60 --retry-delay 1 --retry-all-errors http://localhost:8799/login
# One at a time, because they share the test database.
npm run check:login
npm run check:members
npm run check:content
npm run check:tournaments
kill $server
# Starts its own server, with the yearly fee switched on.
npm run check:payments

# Before the upload: new code may need the new tables, and old code ignores them.
node --env-file=.prod.vars scripts/migrate.mjs
npm run deploy
node --env-file=.prod.vars scripts/fill-entries.mjs
npm run check -- --live
echo "Live: $(git rev-parse --short HEAD)"
