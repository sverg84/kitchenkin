/**
 * Seeds the read-only demo database (demo.kitchenkin.app) with curated,
 * precomputed recipes. See docs/demo.md.
 *
 *   DEMO_DATABASE_URL=postgresql://… bun run demo:seed            # dry run
 *   DEMO_DATABASE_URL=postgresql://… bun run demo:seed -- --apply # write
 *
 * Safety:
 * - Reads only DEMO_DATABASE_URL, never DATABASE_URL, so it cannot pick up
 *   the app's own (production) connection string from apps/web/.env.
 * - Refuses to run if the database has any user other than the demo author.
 * - Idempotent: creates or updates the demo author's recipes by title.
 *   An update replaces that recipe's ingredient rows and photo. Never
 *   deletes recipes or users.
 * - Tags and allergens are precomputed in recipes.json. No Bedrock calls,
 *   no S3 uploads. Photos are served by the app from apps/web/public/demo/.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { z } from "zod";
import {
  allergenSchema,
  imageInputSchema,
  recipeInputBaseSchema,
  recipeTagsInputSchema,
} from "@kk/shared";

const DEMO_AUTHOR = {
  email: "demo@kitchenkin.app",
  name: "KitchenKin Demo Kitchen",
} as const;

const fixtureSchema = recipeInputBaseSchema
  .omit({ image: true, tags: true })
  .extend({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    tags: recipeTagsInputSchema,
    allergens: z.array(allergenSchema),
  })
  .array()
  .superRefine((recipes, ctx) => {
    for (const key of ["slug", "title"] as const) {
      const seen = new Set<string>();
      for (const recipe of recipes) {
        if (seen.has(recipe[key])) {
          ctx.addIssue({
            code: "custom",
            message: `Duplicate ${key}: ${recipe[key]}`,
          });
        }
        seen.add(recipe[key]);
      }
    }
  });

const publicDir = join(import.meta.dir, "../../apps/web/public");

const imageCreditSchema = z.strictObject({
  slug: z.string(),
  /** Path the web app serves the photo at, under apps/web/public. */
  file: z
    .string()
    .regex(/^\/demo\/[a-z0-9-]+\.jpg$/)
    .refine((file) => existsSync(join(publicDir, file)), {
      error: (issue) => `Missing photo: apps/web/public${String(issue.input)}`,
    }),
  /** The Commons rendition the local copy was downloaded from. */
  downloadedFrom: z.url().startsWith("https://upload.wikimedia.org/"),
  source: z.url(),
  author: z.string().nonempty(),
  license: z.string().nonempty(),
  licenseUrl: z.url().optional(),
});

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(join(import.meta.dir, file), "utf8"));
}

async function main() {
  const apply = process.argv.includes("--apply");
  const databaseUrl = process.env.DEMO_DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "Set DEMO_DATABASE_URL to the demo database connection string.",
    );
  }

  const recipes = fixtureSchema.parse(readJson("recipes.json"));
  const images = new Map(
    imageCreditSchema
      .array()
      .parse(readJson("images.json"))
      .map((image) => [image.slug, image]),
  );
  const missingImages = recipes
    .filter((r) => !images.has(r.slug))
    .map((r) => r.slug);
  if (missingImages.length > 0) {
    console.warn(`No image for: ${missingImages.join(", ")}`);
  }

  // @kk/db builds its client from DATABASE_URL at import time.
  process.env.DATABASE_URL = databaseUrl;
  const { prisma } = await import("@kk/db");

  try {
    const otherUsers = await prisma.user.count({
      where: { email: { not: DEMO_AUTHOR.email } },
    });
    if (otherUsers > 0) {
      throw new Error(
        `Refusing to seed: the target database has ${otherUsers} non-demo user(s). ` +
          "Point DEMO_DATABASE_URL at the dedicated demo database.",
      );
    }

    const existingAuthor = await prisma.user.findUnique({
      where: { email: DEMO_AUTHOR.email },
      select: { id: true },
    });
    const existingTitles = new Set(
      existingAuthor
        ? (
            await prisma.recipe.findMany({
              where: { authorId: existingAuthor.id },
              select: { title: true },
            })
          ).map((r) => r.title)
        : [],
    );

    for (const recipe of recipes) {
      const action = existingTitles.has(recipe.title) ? "update" : "create";
      console.log(`${apply ? "" : "[dry run] "}${action}: ${recipe.title}`);
    }
    if (!apply) {
      console.log(
        `\n${recipes.length} recipes validated. Re-run with --apply to write.`,
      );
      return;
    }

    const author = await prisma.user.upsert({
      where: { email: DEMO_AUTHOR.email },
      update: { name: DEMO_AUTHOR.name },
      create: { ...DEMO_AUTHOR, emailVerified: false },
      select: { id: true },
    });

    // Fixture order is display order: the first recipe is the newest.
    const newest = Date.UTC(2026, 0, 1);

    for (const [index, recipe] of recipes.entries()) {
      const { slug, ingredients, ...fields } = recipe;
      const credit = images.get(slug);
      const image = credit
        ? imageInputSchema.parse({ id: `demo-${slug}`, src: credit.file })
        : undefined;
      // Fixture order is display order.
      const ingredientRows = ingredients.map((ingredient, position) => ({
        ...ingredient,
        position,
      }));

      await prisma.$transaction(async (tx) => {
        const existing = await tx.recipe.findFirst({
          where: { authorId: author.id, title: recipe.title },
          select: { id: true },
        });

        if (existing) {
          await tx.image.deleteMany({ where: { recipeId: existing.id } });
          await tx.recipe.update({
            where: { id: existing.id },
            data: {
              ...fields,
              ingredients: { deleteMany: {}, create: ingredientRows },
              image: image ? { create: image } : undefined,
            },
          });
        } else {
          await tx.recipe.create({
            data: {
              ...fields,
              createdAt: new Date(newest - index * 60_000),
              author: { connect: { id: author.id } },
              ingredients: { create: ingredientRows },
              image: image ? { create: image } : undefined,
            },
          });
        }
      });
    }

    console.log(`\nSeeded ${recipes.length} demo recipes.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
