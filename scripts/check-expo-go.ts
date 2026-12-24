/**
 * Fails if apps/mobile could not run in Expo Go.
 *
 * Expo Go ships a fixed set of native modules, so the app may only use native
 * code that Expo Go already contains, at the version it contains. This walks
 * the production dependency tree of apps/mobile and checks that:
 *
 *   - every package with native code is listed in `expo/bundledNativeModules.json`
 *     and its installed version is inside the range listed there;
 *   - `expo-dev-client` is not installed (it implies a development build);
 *   - every config plugin in app.json / app.config.* is on the allowlist below
 *     (a plugin can change native projects, which Expo Go ignores);
 *   - there are no `ios/` or `android/` folders (custom native code).
 *
 *   bun scripts/check-expo-go.ts            # or: bun run check:expo-go
 *   bun scripts/check-expo-go.ts <app-dir>  # check another Expo app
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";

const repoRoot = resolve(import.meta.dir, "..");
const appRoot = resolve(process.argv[2] ?? join(repoRoot, "apps/mobile"));
/** Repo-relative when inside the repo, absolute otherwise. */
const show = (path: string) => {
  const rel = relative(repoRoot, path);
  return rel.startsWith("..") ? path : rel || ".";
};
const appName = show(appRoot);

/**
 * Config plugins of modules that Expo Go bundles. Their plugins only set
 * permissions, assets or Info.plist keys that Expo Go already provides, so the
 * app behaves the same in Expo Go. Anything else needs a development build.
 */
const ALLOWED_PLUGINS = new Set([
  "expo-apple-authentication",
  "expo-asset",
  "expo-audio",
  "expo-calendar",
  "expo-camera",
  "expo-contacts",
  "expo-document-picker",
  "expo-font",
  "expo-image",
  "expo-image-picker",
  "expo-localization",
  "expo-location",
  "expo-media-library",
  "expo-notifications",
  "expo-router",
  "expo-secure-store",
  "expo-sensors",
  "expo-splash-screen",
  "expo-sqlite",
  "expo-status-bar",
  "expo-system-ui",
  "expo-video",
  "expo-web-browser",
]);

/** Packages that Expo Go can never run alongside. */
const FORBIDDEN = new Set(["expo-dev-client"]);

/**
 * `expo` is the SDK. It and everything it depends on (expo-modules-core,
 * @expo/log-box, ...) is what Expo Go is built from, so its subtree is not
 * checked against its own bundled-modules list.
 */
const SDK_PACKAGE = "expo";

type PackageJson = {
  name: string;
  version: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const errors: string[] = [];

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

/**
 * Node-style lookup: the nearest node_modules/<name> above `fromDir`, as a real
 * path (workspace packages are symlinks; their deps resolve from the target).
 */
function findPackageDir(name: string, fromDir: string): string | undefined {
  let dir = fromDir;
  for (;;) {
    const candidate = join(dir, "node_modules", name);
    if (existsSync(join(candidate, "package.json")))
      return realpathSync(candidate);
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

function hasNativeCode(pkgDir: string): boolean {
  return [
    "ios",
    "android",
    "expo-module.config.json",
    "react-native.config.js",
  ].some((entry) => existsSync(join(pkgDir, entry)));
}

// --- Dependencies -----------------------------------------------------------

const expoDir = findPackageDir(SDK_PACKAGE, appRoot);
if (!expoDir) {
  console.error(
    `Cannot find the \`expo\` package from ${appName}. Run \`bun install\` first.`,
  );
  process.exit(1);
}
const bundled = readJson<Record<string, string>>(
  join(expoDir, "bundledNativeModules.json"),
);
const sdkVersion = readJson<PackageJson>(join(expoDir, "package.json")).version;

function collectTree(pkgDir: string, into: Set<string>) {
  if (into.has(pkgDir)) return;
  into.add(pkgDir);
  const pkg = readJson<PackageJson>(join(pkgDir, "package.json"));
  for (const dep of Object.keys({
    ...pkg.dependencies,
    ...pkg.optionalDependencies,
  })) {
    const depDir = findPackageDir(dep, pkgDir);
    if (depDir) collectTree(depDir, into);
  }
}
const sdkDirs = new Set<string>();
collectTree(expoDir, sdkDirs);

const appPackage = readJson<PackageJson>(join(appRoot, "package.json"));
const visited = new Set<string>();
let nativeCount = 0;

/** Walks production dependencies (devDependencies only for the app itself). */
function visit(
  name: string,
  fromDir: string,
  via: string[],
  optional: boolean,
) {
  const pkgDir = findPackageDir(name, fromDir);
  if (!pkgDir) {
    if (!optional)
      errors.push(
        `${[...via, name].join(" > ")}: not installed (run \`bun install\`).`,
      );
    return;
  }
  if (visited.has(pkgDir) || sdkDirs.has(pkgDir)) return;
  visited.add(pkgDir);

  const pkg = readJson<PackageJson>(join(pkgDir, "package.json"));
  const chain = [...via, `${name}@${pkg.version}`].join(" > ");

  if (FORBIDDEN.has(name)) {
    errors.push(
      `${chain}: ${name} needs a development build; Expo Go cannot load it.`,
    );
  }

  if (hasNativeCode(pkgDir)) {
    nativeCount++;
    const range = bundled[name];
    if (!range) {
      errors.push(
        `${chain}: has native code (${show(pkgDir)}) but is not one of the modules ` +
          `Expo Go bundles (expo/bundledNativeModules.json, SDK ${sdkVersion}).`,
      );
    } else if (!Bun.semver.satisfies(pkg.version, range)) {
      errors.push(
        `${chain}: Expo Go (SDK ${sdkVersion}) bundles ${name}@${range}. ` +
          `Run \`bunx expo install --fix\` in ${appName}.`,
      );
    }
  }

  for (const dep of Object.keys(pkg.dependencies ?? {}))
    visit(dep, pkgDir, [...via, name], false);
  for (const dep of Object.keys(pkg.optionalDependencies ?? {}))
    visit(dep, pkgDir, [...via, name], true);
}

const directDeps = {
  ...appPackage.devDependencies,
  ...appPackage.dependencies,
  ...appPackage.optionalDependencies,
};
for (const name of Object.keys(directDeps)) {
  visit(name, appRoot, [], name in (appPackage.optionalDependencies ?? {}));
}

// --- Config plugins ---------------------------------------------------------

// @expo/config evaluates app.json and app.config.{js,ts} the way Expo CLI does.
const requireFromExpo = createRequire(join(expoDir, "package.json"));
const { getConfig } = requireFromExpo(
  "@expo/config",
) as typeof import("@expo/config");
// Plugins must load for `exp.plugins` to be kept, as in `expo start`.
let exp: ReturnType<typeof getConfig>["exp"];
try {
  ({ exp } = getConfig(appRoot, { skipSDKVersionRequirement: true }));
} catch (error) {
  console.error(
    `Cannot read the app config of ${appName}: ${(error as Error).message}`,
  );
  process.exit(1);
}

for (const entry of exp.plugins ?? []) {
  const plugin = Array.isArray(entry) ? entry[0] : entry;
  if (typeof plugin !== "string") {
    errors.push(
      "app config: an inline (function) config plugin can change native code; Expo Go ignores it.",
    );
  } else if (!ALLOWED_PLUGINS.has(plugin)) {
    errors.push(
      `app config: plugin "${plugin}" is not on the Expo Go allowlist in scripts/check-expo-go.ts.`,
    );
  }
}

// --- Custom native code -----------------------------------------------------

for (const folder of ["ios", "android"]) {
  if (existsSync(join(appRoot, folder))) {
    errors.push(
      `${appName}/${folder}/ exists: custom native code (or a prebuild) does not run in Expo Go.`,
    );
  }
}

// --- Report -----------------------------------------------------------------

if (errors.length > 0) {
  console.error(`${appName} is not Expo Go compatible (SDK ${sdkVersion}):\n`);
  for (const error of errors) console.error(`  ✖ ${error}`);
  process.exit(1);
}

console.log(
  `${appName} is Expo Go compatible (SDK ${sdkVersion}): ${visited.size} packages ` +
    `outside the SDK, ` +
    `${nativeCount} with native code, ${(exp.plugins ?? []).length} config plugins.`,
);
