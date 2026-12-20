#!/usr/bin/env bash
# Runs `prisma migrate deploy` from `vercel-build`, only where it's safe.
#
# Preview builds used to migrate the database their DATABASE_URL points at,
# and both Vercel projects pointed previews at the live database. A PR with a
# migration then changed production's schema while production still ran the
# old code (PR #28 took the recipe API down that way). So:
#
# - production: always migrate, so the schema ships with the code that needs it;
# - preview: migrate only when ALLOW_PREVIEW_MIGRATIONS=1, which belongs on a
#   preview database of its own, never on one shared with production;
# - anything else (development, or VERCEL_ENV missing): don't migrate. A
#   missing VERCEL_ENV fails the build, since it means we can't tell a
#   production build apart and skipping its migrations would break the app.
set -euo pipefail

vercel_env="${VERCEL_ENV:-}"

case "$vercel_env" in
  production)
    echo "[migrate] VERCEL_ENV=production: running prisma migrate deploy."
    exec bun run --filter @kk/db prisma:migrate:deploy
    ;;
  preview)
    if [[ "${ALLOW_PREVIEW_MIGRATIONS:-}" == "1" ]]; then
      echo "[migrate] VERCEL_ENV=preview with ALLOW_PREVIEW_MIGRATIONS=1: running prisma migrate deploy."
      exec bun run --filter @kk/db prisma:migrate:deploy
    fi
    echo "[migrate] VERCEL_ENV=preview: skipping prisma migrate deploy." \
      "Set ALLOW_PREVIEW_MIGRATIONS=1 only when previews have their own database."
    ;;
  "")
    echo "[migrate] VERCEL_ENV is not set, so this build can't tell whether it is" \
      "production. Enable Vercel's system environment variables, or run" \
      "\`bun run --filter @kk/db prisma:migrate:deploy\` yourself." >&2
    exit 1
    ;;
  *)
    echo "[migrate] VERCEL_ENV=$vercel_env: skipping prisma migrate deploy."
    ;;
esac
