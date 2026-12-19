-- Replaces the shared Ingredient catalog (implicit many-to-many through
-- _IngredientToRecipe) with per-recipe RecipeIngredient rows, and the
-- "<n> min" prepTime/cookTime strings with whole-minute integers.
--
-- Hand-edited from `prisma migrate diff` so existing recipes keep their
-- ingredients and times. The join table has no order, so carried-over rows
-- are numbered by ingredient name.

-- CreateTable
CREATE TABLE "RecipeIngredient" (
    "id" TEXT NOT NULL,
    "recipeId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "section" TEXT,
    "name" TEXT NOT NULL,
    "amount" TEXT,
    "unit" TEXT,
    "note" TEXT,
    "optional" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "RecipeIngredient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecipeIngredient_recipeId_position_key" ON "RecipeIngredient"("recipeId", "position");

-- AddForeignKey
ALTER TABLE "RecipeIngredient" ADD CONSTRAINT "RecipeIngredient_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy each recipe's linked ingredients ("A" = Ingredient, "B" = Recipe).
INSERT INTO "RecipeIngredient" ("id", "recipeId", "position", "name", "amount", "unit")
SELECT
    gen_random_uuid()::text,
    link."B",
    (row_number() OVER (PARTITION BY link."B" ORDER BY i."name", i."id") - 1)::int,
    i."name",
    NULLIF(trim(i."amount"), ''),
    NULLIF(trim(i."unit"), '')
FROM "_IngredientToRecipe" AS link
JOIN "Ingredient" AS i ON i."id" = link."A";

-- DropForeignKey
ALTER TABLE "_IngredientToRecipe" DROP CONSTRAINT "_IngredientToRecipe_A_fkey";

-- DropForeignKey
ALTER TABLE "_IngredientToRecipe" DROP CONSTRAINT "_IngredientToRecipe_B_fkey";

-- DropTable
DROP TABLE "_IngredientToRecipe";

-- DropTable
DROP TABLE "Ingredient";

-- AlterTable: times as whole minutes, parsed from the leading number of the
-- old "<n> min" strings (0 when there is none).
ALTER TABLE "Recipe" ADD COLUMN "prepMinutes" INTEGER,
ADD COLUMN "cookMinutes" INTEGER;

UPDATE "Recipe" SET
    "prepMinutes" = COALESCE(substring("prepTime" FROM '^\s*(\d+)')::int, 0),
    "cookMinutes" = COALESCE(substring("cookTime" FROM '^\s*(\d+)')::int, 0);

ALTER TABLE "Recipe" ALTER COLUMN "prepMinutes" SET NOT NULL,
ALTER COLUMN "cookMinutes" SET NOT NULL,
ADD CONSTRAINT "Recipe_prepMinutes_check" CHECK ("prepMinutes" >= 0),
ADD CONSTRAINT "Recipe_cookMinutes_check" CHECK ("cookMinutes" >= 0),
DROP COLUMN "prepTime",
DROP COLUMN "cookTime";

-- AlterTable
ALTER TABLE "Recipe" ADD COLUMN "yieldLabel" TEXT;
