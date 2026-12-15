# Public demo environment

`demo.kitchenkin.app` is a read-only copy of KitchenKin with curated sample recipes. It runs the same code from `main` as production, as a second Vercel project with its own database. It has no credentials for anything that costs money or touches production data.

> Status: the code, seed data, and these instructions are in the repo. Provisioning the Vercel project, database, and DNS record is a manual step (below).

## Architecture

```mermaid
flowchart LR
  repo[(GitHub: sverg84/kitchenkin<br/>main branch)]
  subgraph prod [Vercel project: kitchenkin]
    web[Next.js app]
  end
  subgraph demo [Vercel project: kitchenkin-demo<br/>KITCHENKIN_DEMO_MODE=true]
    demoweb[Next.js app<br/>read-only]
  end
  repo --> web
  repo --> demoweb
  web --> pdb[(Production Postgres)]
  web --> redis[(Redis)]
  web --> aws[AWS: Bedrock, S3, image Lambda]
  demoweb --> ddb[(Demo Postgres)]
  demoweb -. images .-> commons[Wikimedia Commons]
```

| Concern | Production | Demo |
| --- | --- | --- |
| Code | `main`, Root Directory `apps/web` | Same repo, branch, and root directory |
| Database | Production Postgres | Separate Postgres database |
| Sign-in | Google, Reddit (Better Auth) | None: no providers are registered |
| Sessions / Redis | Redis secondary storage | Not used |
| Writes | Authenticated users | Rejected (403) |
| Bedrock (allergens, tags) | Called on create/update | Never called; tags and allergens are precomputed |
| Image upload (Lambda → S3) | Authenticated users | Rejected; seed images are hotlinked from Wikimedia Commons |

## What demo mode changes

All behavior hangs off one flag, `KITCHENKIN_DEMO_MODE=true`, read by `isDemoMode()` in [`packages/shared/src/demo-mode.ts`](../packages/shared/src/demo-mode.ts).

1. **Request gate:** [`apps/web/src/proxy.ts`](../apps/web/src/proxy.ts) returns 403 for every `/api/auth/*` route except `get-session` and for every non-GET request. That covers the REST mutations, `/api/image-upload`, and Server Actions. Account pages (`/login`, `/register`, `/profile`, `/recipe/new`, `/recipe/*/edit`) redirect to `/`.
2. **Domain guard:** `createRecipeForUser`, `updateRecipeForUser`, `deleteRecipeForUser`, `setFavorite`, and `imageCreateHandler` in `@kk/domain` throw `ForbiddenError` before doing any work. Even if the proxy were bypassed, no Bedrock call or upload could start.
3. **Auth:** `@kk/auth` registers no social providers and skips Redis. No one can sign in, so there are no sessions.
4. **UI:** a slim banner identifies the demo. Sign-in and favorite controls are hidden.

The demo project also has no AWS credentials, OAuth secrets, Redis URL, or Lambda URL. Each layer would block abuse on its own.

## Demo data

- [`scripts/demo/recipes.json`](../scripts/demo/recipes.json) has 18 hand-curated recipes. They cover every tag and allergen category in the schema.
- Tags and allergens are **precomputed and hand-reviewed**, not live model output. In production they come from Claude Haiku 4.5 on Amazon Bedrock, validated against the same Zod enums. Neither the curated labels nor the model output is a guarantee of allergen safety.
- [`scripts/demo/images.json`](../scripts/demo/images.json) lists one photo per recipe from Wikimedia Commons, with author, license, and source page. The photos are hotlinked, so there is no S3 storage.

  **Known issue before deploying:** Wikimedia rate-limits server-side fetches without a descriptive User-Agent. Next's image optimizer is one such client, and in local testing a cold page load got HTTP 429 for most photos. Fix it before the demo goes public, either by self-hosting the 18 photos (e.g. WebP files under `apps/web/public/demo/`, keeping the attribution in `images.json`) or by serving them `unoptimized` so browsers fetch them directly.
- All recipes belong to the author **KitchenKin Demo Kitchen** (`demo@kitchenkin.app`), which has no linked accounts and cannot sign in.

[`scripts/demo/seed-demo.ts`](../scripts/demo/seed-demo.ts):

- reads only `DEMO_DATABASE_URL`, never `DATABASE_URL`, so it cannot pick up a production connection string from `apps/web/.env`;
- refuses to run if the database contains any user other than the demo author;
- validates the fixture with the app's own Zod schemas;
- does a dry run unless `--apply` is passed;
- is idempotent: it creates or updates the demo author's recipes by title and never deletes anything.

```bash
DEMO_DATABASE_URL="postgresql://…" bun run demo:seed            # dry run
DEMO_DATABASE_URL="postgresql://…" bun run demo:seed -- --apply # write
```

## Setup

### 1. Database

Create a separate Postgres database for the demo, e.g. a free-tier Prisma Postgres or Neon database from the Vercel Marketplace. Do not reuse the production database or its credentials.

Apply migrations, then seed:

```bash
cd packages/db
DATABASE_URL="<demo database url>" bunx prisma migrate deploy
cd ../..
DEMO_DATABASE_URL="<demo database url>" bun run demo:seed -- --apply
```

(The Vercel build also runs `prisma migrate deploy` against the demo database on each deploy, so the schema stays in sync with production.)

### 2. Vercel project

1. **Add New → Project**, import `sverg84/kitchenkin` again, and name it `kitchenkin-demo`.
2. Set **Root Directory** to `apps/web`. Keep the framework preset, build command, and production branch (`main`) the same as production.
3. Add these environment variables (Production scope):

| Variable | Value |
| --- | --- |
| `KITCHENKIN_DEMO_MODE` | `true` |
| `DATABASE_URL` | Demo database URL |
| `AUTH_SECRET` | A new random value (`openssl rand -base64 32`), different from production |
| `BETTER_AUTH_URL` | `https://demo.kitchenkin.app` |

Leave everything else **unset**: `REDIS_URL`, `AUTH_GOOGLE_*`, `AUTH_REDDIT_*`, `AWS_*`, `IMAGE_UPLOAD_ENDPOINT`.

4. Deploy. `KITCHENKIN_DEMO_MODE` is read at build time for static pages, so changing it requires a redeploy.

### 3. DNS

In the demo project, open **Settings → Domains** and add `demo.kitchenkin.app`. Then create the record Vercel shows (normally `CNAME demo → cname.vercel-dns.com`) at the DNS host for `kitchenkin.app`. If the domain's nameservers are already on Vercel, the record is added automatically.

### 4. Verify isolation

Run against the deployed demo (replace the host for a preview URL):

```bash
H=https://demo.kitchenkin.app
curl -s -o /dev/null -w "%{http_code}\n" $H/                                    # 200
curl -s $H/api/recipes?first=1 | head -c 200                                    # demo recipes
curl -s $H/api/auth/get-session                                                 # null
curl -s -o /dev/null -w "%{http_code}\n" -X POST $H/api/auth/sign-in/social     # 403
curl -s -o /dev/null -w "%{http_code}\n" -X POST $H/api/recipes                 # 403
curl -s -o /dev/null -w "%{http_code}\n" -X POST $H/api/image-upload            # 403
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" $H/login               # 307 → /
```

Also confirm in the Vercel dashboard that the demo project has no AWS, Redis, OAuth, or Lambda variables.

## Recurring cost

Expected to be **$0/month** at portfolio traffic:

- **Vercel:** a second project on the existing plan; demo traffic counts toward the same usage allowances.
- **Postgres:** a free-tier database is enough for 18 recipes.
- **Images:** hotlinked from Wikimedia Commons; Vercel image optimization runs on 18 source images.
- **Bedrock, S3, Lambda, Redis:** not configured, so no cost.

Check current free-tier limits when provisioning; they change over time.

## Out of scope (not implemented)

Demo accounts, sign-in, automated database resets, and write access. If demo writes are ever enabled, they would need their own S3 bucket, Lambda URL, and Bedrock budget, plus a reset job.
