/**
 * Renders the app icon, Android adaptive icon layers, splash image and web
 * favicon from the web app's brand mark (apps/web/src/app/icon.svg).
 *
 *   bun apps/mobile/scripts/render-brand-assets.ts
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../..");
const out = (name: string) => join(root, "apps/mobile/assets/images", name);
const source = readFileSync(join(root, "apps/web/src/app/icon.svg"), "utf8");

/** The two Ks and the dots, without the background tiles. */
const mark = source
  .replace(/<rect[^>]*\/>/g, "")
  .replace(/<defs>[\s\S]*?<\/defs>/, "");

/** iOS and stores mask the corners themselves, so the icon is a full square. */
const square = source.replace(/rx="38"/g, 'rx="0"');

/** Scales the 200×200 mark into the middle `fraction` of the canvas (adaptive icon safe zone). */
function centered(svg: string, fraction: number): string {
  const offset = (200 * (1 - fraction)) / 2;
  return svg.replace(
    /(<svg[^>]*>)([\s\S]*)(<\/svg>)/,
    `$1<g transform="translate(${offset} ${offset}) scale(${fraction})">$2</g>$3`,
  );
}

/** Every stroke and fill in one color, for Android's themed (monochrome) icon. */
function monochrome(svg: string): string {
  return svg.replace(/(stroke|fill)="#[0-9A-Fa-f]{6}"/g, '$1="#000000"');
}

async function render(svg: string, size: number, file: string) {
  await sharp(Buffer.from(svg), { density: 72 * (size / 200) * 2 })
    .resize(size, size)
    .png()
    .toFile(out(file));
  console.log(`wrote ${file} (${size}px)`);
}

await render(square, 1024, "icon.png");
await render(centered(mark, 0.62), 1024, "android-icon-foreground.png");
await render(
  monochrome(centered(mark, 0.62)),
  1024,
  "android-icon-monochrome.png",
);
await render(source, 512, "splash-icon.png");
await render(source, 48, "favicon.png");
