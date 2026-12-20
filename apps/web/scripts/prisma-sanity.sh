#!/usr/bin/env bash
set -euo pipefail

if [[ -f ".env" ]]; then
  # Prisma validate requires DATABASE_URL in this project.
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

# The schema and prisma.config.ts live in packages/db. validate and generate
# never connect, but the config requires DATABASE_URL to be set.
cd "$(dirname "$0")/../../../packages/db"
export DATABASE_URL="${DATABASE_URL:-postgresql://prisma-sanity@localhost:5432/unused}"

echo "[prisma-sanity] Running prisma validate..."
bunx prisma validate

echo "[prisma-sanity] Running prisma generate..."
bunx prisma generate

echo "[prisma-sanity] OK"
