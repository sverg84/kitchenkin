# KitchenKin

A full-stack recipe-sharing app. People post recipes with photos; KitchenKin tags each one and flags common allergens using Claude on Amazon Bedrock, and makes them searchable on web and mobile from one shared domain layer and REST API.

**[Live app](https://www.kitchenkin.app)** · **[Live demo](https://demo.kitchenkin.app)** (read-only, no sign-in) · **[Design system (KKDS)](https://github.com/sverg84/kkds)** · [REST API contract](docs/api.md) · [Demo setup](docs/demo.md)

![KitchenKin home page: “What are you cooking tonight?” above a recipe search with suggestions, next to a plate of shrimp pad thai](docs/images/home.jpg)

<table>
  <tr>
    <td width="68%"><img src="docs/images/recipe-detail.jpg" alt="Recipe detail page with photo, tags, allergen list, ingredients, and instructions"></td>
    <td width="32%"><img src="docs/images/home-mobile.jpg" alt="KitchenKin home page on a phone-sized screen"></td>
  </tr>
</table>

<sub>Screenshots are from the read-only demo build (`KITCHENKIN_DEMO_MODE`) with curated sample recipes. Photos are from Wikimedia Commons; credits are in <a href="scripts/demo/images.json">scripts/demo/images.json</a>.</sub>

## Features

- **Home page** that introduces the app: recipe search, an example of drafting from a photo, and the three newest recipes.
- **Browse and search** recipes with infinite scroll, using cursor pagination over `(createdAt, id)`.
- **Create, edit, and delete** your own recipes: ingredients, steps, prep and cook times, servings, and a photo.
- **AI tags and allergen detection.** On save, Claude Haiku 4.5 on Amazon Bedrock picks tags from a closed list (Weeknight, One Pot, Vegan, …). It also flags nine major allergen categories, and the response is validated before anything is stored.
- **Recipe from a photo.** On a new recipe, add a photo of the finished dish and choose **Fill in from photo**. Claude on Amazon Bedrock drafts the title, description, ingredients with estimated amounts, steps, times, servings and tags. The draft uses structured outputs, is validated against the form's schema, and stays editable; amounts it can't express in the form's format are left blank for you to fill in, and **Undo** restores what you had.
- **Image pipeline.** Uploads are converted to WebP, named by their content hash (so duplicates are stored once), stored in S3, and served from CloudFront.
- **Favorites and profiles.** Favorite any recipe, and see your own recipes and favorites on your profile.
- **Sign-in** with Google or Reddit via Better Auth, on web and mobile.
- **Mobile app.** An Expo app with everything above, built on [KKDS Mobile](https://github.com/sverg84/kkds/tree/main/artifacts/kitchenkin-mobile). It runs in Expo Go, with no custom native code, and shares the web app's data and form logic through `@kk/client`.

## Architecture

```mermaid
flowchart LR
  subgraph clients [Clients]
    web["Web<br/>Next.js 16 · React 19"]
    mobile["Mobile<br/>Expo SDK 58"]
  end

  subgraph vercel ["Next.js server (Vercel)"]
    rsc["Server Components<br/>+ Server Actions"]
    rest["REST route handlers<br/>/api/recipes, /api/image-upload"]
    authr["Better Auth<br/>/api/auth/*"]
    domain["@kk/domain<br/>recipe services"]
    aws["@kk/aws"]
  end

  web --> rsc
  web -- "TanStack Query" --> rest
  mobile -- "TanStack Query<br/>+ session cookie" --> rest
  web & mobile --> authr
  rsc --> domain
  rest --> domain
  domain --> db[("PostgreSQL<br/>Prisma")]
  authr --> db
  authr --> redis[("Redis<br/>session cache")]
  domain --> aws
  aws --> bedrock["Amazon Bedrock<br/>Claude Haiku 4.5"]
  aws -- "sharp → WebP upload,<br/>delete" --> s3[("S3")]
  s3 --> cdn["CloudFront"]
```

The repo is a Bun workspace:

| Path                                 | Role                                                                                                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)               | Next.js App Router app: pages, REST route handlers, Server Actions, Better Auth endpoint                                                                                                |
| [`apps/mobile`](apps/mobile)         | Expo Router app (runs in Expo Go) using the same REST API, auth and client logic                                                                                                        |
| [`packages/domain`](packages/domain) | Server-only recipe services: queries, mutations, ownership checks, favorites                                                                                                            |
| [`packages/shared`](packages/shared) | Zod schemas, API DTOs, typed API client, query keys, and the home page's fixed content. Used by web, mobile, and server.                                                                |
| [`packages/client`](packages/client) | React data and form logic shared by web and mobile: TanStack Query hooks (optimistic favorites), photo upload and drafts, and `useRecipeForm`. No DOM, Next.js or React Native imports. |
| [`packages/aws`](packages/aws)       | Bedrock tag and allergen detection, image upload (sharp → WebP) and delete in S3                                                                                                        |
| [`packages/auth`](packages/auth)     | Better Auth configuration (Prisma adapter, Redis secondary storage, Expo plugin)                                                                                                        |
| [`packages/redis`](packages/redis)   | Shared ioredis client (auth's secondary storage) and a fail-open fixed-window rate limit (photo drafts)                                                                                 |
| [`packages/db`](packages/db)         | Prisma schema, migrations, generated client                                                                                                                                             |

### Design decisions

**REST and shared Zod schemas instead of GraphQL.** KitchenKin started with a GraphQL API (Pothos and Apollo) running as a separate Vercel deployment. That deployment needed repeated bundling and cold-start fixes, and the only consumers were this app's own web and mobile clients. The API is now a small set of [REST routes](docs/api.md) inside the Next.js app, so there is one deployment. Request and response shapes are Zod schemas in `@kk/shared`, so the server validates the same types the clients compile against. The trade-off: no introspection or generated client, so `docs/api.md` and the schemas are the contract.

**One client layer for two apps.** The web and mobile apps render with different KKDS packages (`@sverg84/kkds-web`, `@sverg84/kkds-mobile`) but share everything above the markup: `@kk/client`'s queries, mutations and recipe form logic, and KKDS's own shared hooks for editors and steppers. A fix to the form's behaviour lands on both platforms at once. The trade-off is that the hooks have to stay free of platform APIs; platform work (HEIC conversion in the browser, the image picker on mobile) is passed in as callbacks.

**One domain layer, two ways in.** Server Components and Server Actions call `@kk/domain` directly, with no HTTP hop. Client components and the mobile app go through REST handlers that call the same functions. Ownership checks live in the domain functions, not the routes, so both paths enforce them.

**Model output is treated as untrusted input.** The Bedrock calls use temperature 0 and a system prompt that lists the allowed labels. The response is parsed as JSON (with Markdown code fences stripped) and validated against Zod enums that match the Prisma enums. Anything outside the list fails validation instead of reaching the database. Tags are generated only when the author leaves them empty. Allergens are detected on create and recomputed when an edit includes the title and ingredients. The trade-off is that the AI calls run inline with save, adding latency, and a Bedrock failure fails the save.

**Images are content-addressed.** `@kk/aws` hashes the uploaded bytes (SHA-256), skips the write if an object with that hash already exists, and otherwise converts the image to WebP with sharp and stores it in S3 for CloudFront. Upload, image deletes and allergen detection all started as Lambdas. They now run in the app server, behind the session check in `/api/image-upload`, which removes a signed HTTP hop and a manual deploy step. The trade-off is sharp's native binary in the Vercel function bundle, and uploads are capped by Vercel's 4.5 MB request body limit.

**Sessions in Postgres, cached in Redis.** Better Auth stores sessions in Postgres and uses Redis as secondary storage, plus a 5-minute signed cookie cache. Redis errors are caught and logged, so a Redis outage slows auth down instead of breaking it. Mobile uses Better Auth's Expo plugin: the session cookie lives in SecureStore and is sent on REST calls.

**Rendering under Next 16 Cache Components.** Pages ship a static shell and stream request-specific data (sessions, `isFavorited`) through Suspense. Lists are client islands using TanStack Query infinite queries over the REST API, with cache updates for favorites.

## Status and limitations

- **Web** is the primary, feature-complete client and is deployed at [kitchenkin.app](https://www.kitchenkin.app).
- **Mobile** has the web app's home page, recipe and account features and runs in Expo Go (SDK 58). It's tested with jest-expo screen tests in CI and Maestro flows on the iOS simulator locally; Android is untested so far. Store builds (EAS) are configured but not yet published.
- **Allergen labels are AI-generated and may be wrong or incomplete.** They are a convenience, not medical or food-safety advice. In the demo they are precomputed and hand-reviewed.
- **The web UI is built on [KKDS](https://github.com/sverg84/kkds)** (`@sverg84/kkds-web`), the design system extracted from this app's visual language. The app's Tailwind theme maps onto KKDS tokens in `apps/web/src/app/globals.css`.
- Pull requests run lint, a format check, typecheck, unit tests, the web page tests, the Expo Go check, the mobile screen tests and an iOS bundle ([`ci.yml`](.github/workflows/ci.yml)). `bun run test` covers schemas, the domain, image conversion with S3 stubbed, and `@kk/client`'s hooks and recipe form. `bun run e2e:web` runs Playwright on the home, recipe list and sign-in pages: axe and reflow at 320 to 1440px in light and dark, keyboard use, and returning after sign-in. Creating, editing and profile pages have no automated UI tests.

## Running locally

Requires [Bun](https://bun.sh), Node 22, and PostgreSQL. Redis, the OAuth apps, and AWS credentials are needed for sign-in, AI tagging, and image upload.

Create `apps/web/.env` with the variables below, then:

```bash
bun install
cd packages/db && bunx prisma migrate deploy && cd ../..
bun run dev                  # http://localhost:3000
```

| Variable (`apps/web/.env`)                                    | Used for                                                                                                                                                                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                                | PostgreSQL (also needed by `prisma generate`)                                                                                                                                                                                  |
| `AUTH_SECRET`, `BETTER_AUTH_URL`                              | Better Auth                                                                                                                                                                                                                    |
| `AUTH_GOOGLE_ID` / `_SECRET`, `AUTH_REDDIT_ID` / `_SECRET`    | OAuth sign-in                                                                                                                                                                                                                  |
| `REDIS_URL`                                                   | Session secondary storage                                                                                                                                                                                                      |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET` | Bedrock and S3 via `@kk/aws` (bucket defaults to `kitchenkin-local` in development)                                                                                                                                            |
| `AWS_CLOUDFRONT_URL`                                          | CloudFront base URL for the bucket, used in uploaded image URLs (defaults to the dev distribution in development)                                                                                                              |
| `AWS_BEDROCK_MODEL_ID` (optional)                             | Bedrock model or inference-profile ID for tags and allergens. Default `global.anthropic.claude-haiku-4-5-20251001-v1:0`                                                                                                        |
| `AWS_BEDROCK_VISION_MODEL_ID` (optional)                      | Bedrock model or inference-profile ID for **Fill in from photo**. Falls back to `AWS_BEDROCK_MODEL_ID`. Recommended: the Claude Haiku 5.5 global inference profile (look up its ID with `aws bedrock list-inference-profiles`) |
| `AWS_BEDROCK_REGION`, `AWS_S3_REGION` (optional)              | Defaults `us-west-2` and `us-west-1`                                                                                                                                                                                           |

To explore the UI without any of those services, run the [read-only demo mode](docs/demo.md) against a local database seeded with `bun run demo:seed`.

Mobile: copy `apps/mobile/.env.example` to `apps/mobile/.env.local`, then `bun run dev:mobile` and open it in Expo Go or the iOS simulator. Testing on a phone, signing in, and the simulator E2E flows are in [apps/mobile/README.md](apps/mobile/README.md).

Checks: `bun run lint`, `bun run format:check` (`bun run format` fixes it), `bun run typecheck`, `bun run test`, `bun run check:expo-go`, and `bunx jest` in `apps/mobile`.

Web page tests: `createdb -T template0 kitchenkin_web_e2e`, `bunx playwright install chromium` in `apps/web`, then `bun run e2e:web`. The tests reseed and empty that database, and start their own server on port 3100 (stop any other `next dev` for this checkout first). `WEB_E2E_DATABASE_URL` points them at another local database whose name contains "e2e".

## Deployment

- **Production:** one Vercel project with Root Directory `apps/web`. Production builds run `prisma migrate deploy` before `next build`.
- **Preview builds don't migrate** unless the preview environment sets `ALLOW_PREVIEW_MIGRATIONS=1` ([`apps/web/scripts/migrate-on-deploy.sh`](apps/web/scripts/migrate-on-deploy.sh)). Set it only when previews have a database of their own: a preview that migrated a database shared with production would change production's schema before its code ships. Until then, a PR with a migration has a preview that runs its new code against the old schema.
- **Demo:** [demo.kitchenkin.app](https://demo.kitchenkin.app), a second Vercel project from the same branch with its own database and no AWS, OAuth, or Redis credentials. Setup and isolation checks are in [docs/demo.md](docs/demo.md).
- **AWS:** the IAM user for `@kk/aws` needs Bedrock `InvokeModel` on the configured inference profiles (Claude Haiku 4.5 global by default, and the vision model's profile if `AWS_BEDROCK_VISION_MODEL_ID` names another one). A global profile also needs `InvokeModel` on its foundation model ARNs (`arn:aws:bedrock:*::foundation-model/…` and the region-less `arn:aws:bedrock:::foundation-model/…`), and the first call to a new model needs `aws-marketplace:ViewSubscriptions` and `aws-marketplace:Subscribe`. It also needs `s3:ListBucket` on the bucket and `s3:PutObject` / `s3:DeleteObject` on its objects.

## Related

[**KKDS: KitchenKin Design System**](https://github.com/sverg84/kkds). React components, design tokens, and light and dark themes derived from this app, published as [`@sverg84/kkds-web`](https://www.npmjs.com/package/@sverg84/kkds-web).

When a KKDS release reaches npm, its release workflow starts Dependabot here, which opens one PR bumping `@sverg84/kkds-web`, `@sverg84/kkds-mobile` and `@sverg84/kkds-common` together ([`dependabot.yml`](.github/dependabot.yml)). Nothing merges automatically.
