# KitchenKin Mobile (Expo)

The KitchenKin app for iOS and Android, at parity with the web app: a home screen that introduces KitchenKin, browse and search recipes, recipe detail with servings scaling and allergens, favorites, your profile and recipes, create and edit with a photo (camera or library) and **Fill in from photo**, delete, Google and Reddit sign-in, and a Light / Dark / Match device setting.

**It runs in Expo Go.** Every native module is one Expo Go bundles (`bun run check:expo-go` enforces it), so there is no development build to make, and a store build contains no custom native code.

- UI: [`@sverg84/kkds-mobile`](https://github.com/sverg84/kkds/tree/main/artifacts/kitchenkin-mobile), KitchenKin's design system for React Native.
- Data and forms: [`@kk/client`](../../packages/client), shared with the web app (queries, optimistic favorites, uploads, and `useRecipeForm`).
- Home screen: the suggestions and example draft are fixed content in [`@kk/shared`](../../packages/shared/src/home-content.ts), used by both apps.
- API: the web app's REST routes and Better Auth ([docs/api.md](../../docs/api.md)).

## Run it

From the repository root:

```bash
bun install
bun run dev:web                         # the web app and API on :3000
cp apps/mobile/.env.example apps/mobile/.env.local
bun run dev:mobile                      # Metro; press i for the iOS simulator
```

| Variable (`apps/mobile/.env.local`) | Purpose                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `EXPO_PUBLIC_AUTH_ORIGIN`           | The web app: `http://127.0.0.1:3000` for the simulator; see below for a phone |
| `EXPO_PUBLIC_KITCHENKIN_DEMO_MODE`  | `true` hides sign-in and editing, like the web demo                           |
| `EXPO_PUBLIC_E2E_AUTH`              | `1` shows the local test account's email sign-in (E2E only)                   |

### On your phone (Expo Go)

1. Install **Expo Go** from the App Store or Google Play. It runs SDK 58, the SDK this app uses.
2. Point `EXPO_PUBLIC_AUTH_ORIGIN` at a server the phone can reach:
   - **Browsing only:** `http://<your Mac's LAN IP>:3000`, with `bun run dev:web -- --hostname 0.0.0.0`.
   - **Signing in:** an HTTPS origin, because Google rejects redirect URLs on LAN IPs. Use a Vercel Preview deployment whose Preview environment sets `BETTER_AUTH_TRUSTED_ORIGINS=exp://*`, so Better Auth accepts Expo Go's `exp://` return URL. Never set that on Production.
3. `bun run dev:mobile` and scan the QR code with the Camera app (iOS) or Expo Go (Android).

Photos: the app converts what you pick or shoot to a JPEG no larger than 1600px before uploading, since iPhones shoot HEIC and the API's body limit is 4.5 MB.

## Test it

```bash
cd apps/mobile
bunx jest            # screens on React Native's renderer, against a fake API
bunx tsc --noEmit -p .
cd ../.. && bun run check:expo-go
```

### End to end on the iOS simulator (Maestro)

Flows in [`e2e/`](e2e) drive Expo Go on the booted simulator: the home screen, browse and search, recipe detail, the Appearance setting, and, signed in with a local test account, sharing a recipe, favorites, edit and delete. They need Maestro (`brew install mobile-dev-inc/tap/maestro`), Java 17 or later, and a local stack:

```bash
createdb -T template0 kitchenkin_e2e
export E2E_DATABASE_URL=postgresql://$(whoami)@localhost:5432/kitchenkin_e2e
bun run e2e:prepare        # demo recipes + the test account (scripts/e2e/test-account.ts)

# web, in E2E mode: email sign-in for the test account, no OAuth or Redis needed
cd apps/web && DATABASE_URL=$E2E_DATABASE_URL KK_E2E_AUTH=1 AUTH_SECRET=local-e2e \
  BETTER_AUTH_URL=http://127.0.0.1:3000 bun run dev

# Metro
cd apps/mobile && EXPO_PUBLIC_AUTH_ORIGIN=http://127.0.0.1:3000 EXPO_PUBLIC_E2E_AUTH=1 bunx expo start --localhost

bun run e2e:mobile         # or: bun run e2e:mobile 01-browse
```

`KK_E2E_AUTH` is ignored when `NODE_ENV` is `production` (every Vercel build) and in demo mode. Creating a recipe and Fill in from photo call Bedrock and S3, so they're checked by hand on a device against a Preview deployment.

## Release

`eas.json` has `preview` and `production` profiles pointing at `https://www.kitchenkin.app`. Builds need an Expo account (`bunx eas login`); then `bunx eas build --platform ios --profile production` and `bunx eas submit`. Because the app uses only Expo Go's modules, the same code you test in Expo Go is what ships.

`app.config.ts` sets the bundle identifier and package to `app.kitchenkin`; change them before the first store build if you want different ones. Icons and the splash are rendered from the web app's brand mark: `bun apps/mobile/scripts/render-brand-assets.ts`.
