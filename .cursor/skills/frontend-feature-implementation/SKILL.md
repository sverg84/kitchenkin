---
name: frontend-feature-implementation
description: Implements frontend features in KK’s Next.js app using Tailwind CSS and the KKDS design system (`@sverg84/kkds-web`). Use when adding UI, wiring TanStack Query or RSC/domain data, defining component/state/data flow, or ensuring accessibility without new UI frameworks.
---

# Frontend Feature Implementation (Next.js + Tailwind + KKDS)

Implement frontend features in the Next.js app using Tailwind CSS and KKDS components.

## KK frontend touchpoints

- **App Router pages**: `apps/web/src/app/**/page.tsx` — prefer RSC + `@kk/domain` for server reads.
- **Feature components**: `apps/web/src/components/**`
- **UI primitives and recipe composites**: `@sverg84/kkds-web` (Base UI underneath; polymorphism via `render`, not `asChild`). In Server Components import from `@sverg84/kkds-web/server` (no `"use client"`; helpers such as `isDietaryTag` and `renderLink` / `renderImage` work there). Links that look like buttons use `<ButtonLink render={<Link href="…" />}>`, never `Button render={<Link />}`.
- **TanStack Query**: `apps/web/src/lib/query/hooks/**`, `apps/web/src/app/providers.tsx`
- **Shared client layer**: `@kk/shared` — `api-client`, `queryKeys`, `RecipeDTO` types
- **Server Actions (web writes)**: `apps/web/src/lib/prisma/server-actions.ts`
- **REST API contract**: `docs/api.md`

## Data fetching patterns

| Use case                            | Pattern                                                       |
| ----------------------------------- | ------------------------------------------------------------- |
| Server-rendered detail page         | RSC calls `@kk/domain` directly                               |
| Interactive lists / infinite scroll | `"use client"` + `useInfiniteQuery` + `/api/*`                |
| Form create/update                  | Server Actions → `@kk/domain`                                 |
| URL-driven search                   | `?search=` in router; include `search` in TanStack `queryKey` |

Mobile uses the same REST routes via `@kk/shared` `createApiClient` — see `.cursor/skills/tanstack-query/SKILL.md`.

## Implementation workflow

1. Identify UI changes + loading/empty/error states
2. Choose RSC vs client island (TanStack) per table above
3. Use KKDS components first; match Tailwind patterns in neighboring files. Repeatable rows (`IngredientEditor`, `StepEditor`) go through a react-hook-form `Controller` with `getRowErrors`.
4. Server Actions return a result; the client invalidates `queryKeys.recipes.*`, confirms with `useToast`, then navigates
