# KitchenKin REST API

Authoritative contract for HTTP routes under `apps/web/src/app/api/`. Mobile and web client islands call these endpoints; RSC pages and Server Actions may call `@kk/domain` directly without HTTP.

## Conventions

| Concern        | Convention                                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base path      | `/api` (same origin on web; `{EXPO_PUBLIC_AUTH_ORIGIN}/api` on mobile)                                                                                                     |
| Auth           | Session cookie from Better Auth (`/api/auth/*`). Route handlers resolve the session with `requireUserId` / `getOptionalUserId` in `apps/web/src/lib/api/route-handler.ts`. |
| Mobile headers | `Cookie` (Better Auth session) + `expo-origin`                                                                                                                             |
| Errors         | `{ "error": string, "code"?: string }` with HTTP 400/401/403/404/500                                                                                                       |
| IDs            | Prisma `id` (cuid) in all JSON — no `rawId`                                                                                                                                |
| Pagination     | `?first=24&after=<base64url-cursor>`                                                                                                                                       |

## Pagination

Cursor is base64url-encoded JSON: `{ "createdAt": "<ISO8601>", "id": "<cuid>" }`.

Connection response shape (for TanStack `useInfiniteQuery`):

```json
{
  "edges": [{ "cursor": "...", "node": {/* RecipeDTO */} }],
  "pageInfo": {
    "hasNextPage": true,
    "hasPreviousPage": false,
    "startCursor": "...",
    "endCursor": "..."
  },
  "exists": true
}
```

## Endpoints

### `GET /api/recipes`

Public recipe search/list.

| Query    | Type   | Default | Description                               |
| -------- | ------ | ------- | ----------------------------------------- |
| `first`  | number | 24      | Page size                                 |
| `after`  | string | —       | Cursor from previous page                 |
| `search` | string | —       | Case-insensitive title/description filter |

When a session is present, each node includes `isFavorited` for the current user; anonymous responses use `isFavorited: false`.

**Response:** `RecipeConnection` (see Zod `recipeConnectionSchema` in `@kk/shared`).

### `GET /api/recipes/mine`

Authenticated user's authored recipes. **401** if no session.

| Query | `first`, `after` |

**Response:** `RecipeConnection`

### `GET /api/recipes/favorites`

Authenticated user's favorited recipes. **401** if no session.

| Query | `first`, `after` |

**Response:** `RecipeConnection`

### `GET /api/recipes/:id`

Public recipe detail. When a session is present, `isFavorited` reflects the current user; otherwise `false`.

**Response:** `RecipeDTO`  
**404:** `{ "error": "Recipe not found", "code": "NOT_FOUND" }`

### `POST /api/recipes`

Create recipe (mobile). **401** if no session.

**Body:** `CreateRecipeInput` (Zod `createRecipeInputSchema` in `@kk/shared`). Includes `tags: RecipeTag[]` (default `[]`). When `tags` is empty on create, the server AI-fills from the closed allowlist.

- `prepMinutes`, `cookMinutes`: whole minutes from 0 to 10080. `yieldLabel` (optional): up to 40 characters.
- `ingredients`: at least one, in display order (the array index is the position). Each is `{ section?, name, amount?, unit?, note?, optional? }`. Blank strings become `null`.
  - `amount` is a number, fraction, mixed number or decimal (up to 2 places), or a range of two joined by `-`, `–` or `to`.
  - A `unit` needs an `amount`.
  - A section's rows must be consecutive, and rows without a section come before the first one.

**Response:** `{ "id": "<cuid>" }` with **201**

### `PATCH /api/recipes/:id`

Update recipe (mobile). **401** / **403** if not author.

**Body:** `UpdateRecipeInput` (partial; `id` required). `ingredients`, when sent, replaces all of the recipe's rows. `yieldLabel: null` or `""` clears it. If `tags` is omitted, existing tags are unchanged. If `tags` is `[]`, the server AI-fills. If `tags` is non-empty, those values are persisted as-is. If `image` is omitted, the photo is unchanged; `image: { id, src }` (from `POST /api/image-upload`) replaces it; `image: null` removes it. A replaced or removed photo is deleted from S3 unless another recipe still uses the same file.

**Response:** `{ "id": "<cuid>" }`

### `DELETE /api/recipes/:id`

Delete recipe (mobile). **401** / **403** if not author.

**Response:** `{ "success": true }`

### `POST /api/recipes/:id/favorite`

Set favorite state for current user (idempotent). **401** if no session. **400** if body is missing or invalid.

**Body:** `{ "favorited": boolean }` (Zod `setFavoriteBodySchema`)

**Response:** `{ "favorited": boolean }` (Zod `setFavoriteResponseSchema`) — resulting state after the operation. Already-in-desired-state is a no-op that still returns that state.

### `POST /api/image-upload`

Recipe form image upload. **401** if no session. The server converts the image to WebP with sharp and stores it in S3 as `<sha256 of original bytes>.webp`, reusing an existing object with the same hash.

| Body | `multipart/form-data` with field `image` (file) |
| Response | `{ "id": string, "src": string }` (content hash + CloudFront URL) |
| Errors | **400** if `image` missing or not an allowed image type; **401** without session |

### `POST /api/recipe-drafts`

Drafts a recipe from a photo of a finished dish, for the recipe form's **Fill in from photo**. **401** if no session. The server shrinks the photo (long edge 1568 px, JPEG, EXIF removed) and asks Claude on Amazon Bedrock for a draft using structured outputs, then validates it with `recipeDraftResponseSchema`. Nothing is stored.

| Body | `multipart/form-data` with field `image` (file; same types as `/api/image-upload`) |
| Response | `{ "draft": RecipeDraft }`: `title`, `description`, `servings`, `prepMinutes`, `cookMinutes`, `ingredients[{ name, amount, unit, note, optional }]`, `instructions[]`, `tags[]`. Ingredient `amount`, `unit` and `note` may be `""` (counted items have no unit; "to taste" has no amount), and an `amount` that didn't fit the format is also `""`. `prepMinutes` or `cookMinutes` is `null` when the model gave no usable number. Drafts have no ingredient sections |
| Errors | **400** if `image` missing, not an allowed image type, or its bytes aren't that format (checked before the rate limit, so it doesn't count); **401** without session; **422** `NOT_FOOD` if the photo isn't a dish; **429** `RATE_LIMITED` after 20 drafts by the same user in the current clock hour, with a `Retry-After` header in seconds (counted in Redis; if Redis is unreachable the limit is skipped); **502** if the model call or its output failed (the client should let the user fill in the form by hand) |

## Types

Zod schemas and inferred TypeScript types live in `packages/shared/src/api/`. Key exports:

- `RecipeDTO` — list card + detail fields (includes `tags: RecipeTag[]`, `isFavorited: boolean`). Times are whole minutes, `prepMinutes` and `cookMinutes` (`0` = no cooking), and `yieldLabel` is what the recipe makes ("24 cookies") or `null`. `ingredients` are in display order, each `{ id, section, name, amount, unit, note, optional }` with `section`, `amount`, `unit` and `note` nullable. `section` is the group heading; rows with the same section are consecutive, and rows with `section: null` come before the first one. `amount` is text as written (`"1/2"`, `"2 1/2"`, `"2-3"`)
- `RecipeConnection`
- `setFavoriteBodySchema` / `setFavoriteResponseSchema`
- `paginationQuerySchema`
- `recipeTagSchema` / `RECIPE_TAG_LABELS` — closed tag allowlist
- `recipeDraftSchema` / `RecipeDraft` — photo draft in the recipe form's shape (`packages/shared/src/recipe-draft.ts`)

## Client patterns

### Both apps: `@kk/client`

Web and mobile call the API through the same hooks in [`packages/client`](../packages/client) (`useRecipes`, `useRecipe`, `useSetFavorite`, `useCreateRecipe`, …), given an `ApiClient` by `KkClientProvider`. Non-2xx responses throw `ApiRequestError` (`message` from the body's `error`, plus `status` and `code`). Multipart bodies (`FormData`) are sent as-is.

### Web browser

`webApiClient` from `@kk/shared`: same-origin `/api` paths with session cookies (`credentials: "include"`).

### Mobile (Expo)

`mobileApiClient` (`apps/mobile/src/lib/api-client.ts`): the Better Auth session cookie from SecureStore in a `cookie` header, plus `expo-origin`. Image uploads send the picked JPEG by URI (`{ uri, name, type }` in `FormData`), since React Native's `FormData` can't hold bytes. Demo photos come back as paths (`/demo/…`) and are resolved against `EXPO_PUBLIC_AUTH_ORIGIN`.

### URL-driven search (web home)

Search updates `?search=` via Next.js router. TanStack `useInfiniteQuery` `queryKey` must include `search` from `useSearchParams()` so changing the URL refetches from page 1.

## Environment variables (post-migration)

| Variable                                                           | App    | Purpose                                                                                                                                  |
| ------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                     | web    | Prisma (PostgreSQL)                                                                                                                      |
| `REDIS_URL`                                                        | web    | Better Auth secondary storage (required at startup; failures degrade to the database)                                                    |
| `AUTH_SECRET`, `AUTH_GOOGLE_*`, `AUTH_REDDIT_*`, `BETTER_AUTH_URL` | web    | Better Auth                                                                                                                              |
| `BETTER_AUTH_TRUSTED_ORIGINS`                                      | web    | Extra trusted origins, comma-separated. Set `exp://*` on a **Preview** environment to sign in from Expo Go; never on Production          |
| `KK_E2E_AUTH`                                                      | web    | `1` enables email sign-in for the local E2E test account, and makes OAuth and Redis optional. Ignored in production builds and demo mode |
| `EXPO_PUBLIC_AUTH_ORIGIN`                                          | mobile | The web app's origin (API and Better Auth)                                                                                               |
| `AWS_*`                                                            | web    | `@kk/aws`: Bedrock (allergens, tags) and S3 image upload/delete                                                                          |
| `AWS_CLOUDFRONT_URL`                                               | web    | CloudFront base URL in uploaded image `src`                                                                                              |
| `AWS_BEDROCK_MODEL_ID`                                             | web    | Optional Bedrock model / inference-profile ID (default Claude Haiku 4.5 global)                                                          |
| `EXPO_PUBLIC_AUTH_ORIGIN`                                          | mobile | Web origin for API + auth                                                                                                                |

`IMAGE_DELETE_ENDPOINT` and `DETECT_ALLERGENS_ENDPOINT` are no longer read; that logic moved into `@kk/aws`.

**Removed after migration:** `GRAPHQL_*`, `NEXT_PUBLIC_GRAPHQL_*`, `EXPO_PUBLIC_GRAPHQL_*`, `CORS_ALLOWED_ORIGINS` (api-only), `GRAPHQL_UPSTREAM_URL`
