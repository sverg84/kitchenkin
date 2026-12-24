"use server";

import { auth } from "@/auth";
import {
  createRecipeInputSchema,
  updateRecipeInputSchema,
  type CreateRecipeInput,
  type UpdateRecipeInput,
} from "@kk/shared";
import {
  createRecipeForUser,
  updateRecipeForUser,
  deleteRecipeForUser,
} from "@kk/domain";
import { revalidatePath } from "next/cache";

/**
 * Results are returned instead of redirecting so the client can confirm the
 * change (toast) before it navigates.
 */
export type RecipeActionResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

async function authorizedInvariant(): Promise<string> {
  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Unauthorized. Please log in.");
  }

  return session.user.id;
}

function toError(error: unknown): RecipeActionResult {
  return {
    ok: false,
    error:
      error instanceof Error
        ? error.message
        : "Something went wrong. Try again.",
  };
}

export async function createRecipe(data: unknown): Promise<RecipeActionResult> {
  try {
    const userId = await authorizedInvariant();
    const input = createRecipeInputSchema.parse(
      data,
    ) satisfies CreateRecipeInput;
    const recipe = await createRecipeForUser(userId, input);
    return { ok: true, id: recipe.id };
  } catch (error) {
    return toError(error);
  }
}

export async function updateRecipe(data: unknown): Promise<RecipeActionResult> {
  try {
    const userId = await authorizedInvariant();
    const input = updateRecipeInputSchema.parse(
      data,
    ) satisfies UpdateRecipeInput;
    const recipe = await updateRecipeForUser(userId, input);
    revalidatePath(`/recipe/${recipe.id}`);
    return { ok: true, id: recipe.id };
  } catch (error) {
    return toError(error);
  }
}

export async function deleteRecipe(id: string): Promise<RecipeActionResult> {
  try {
    const userId = await authorizedInvariant();
    await deleteRecipeForUser(userId, id);
    revalidatePath(`/recipe/${id}`);
    return { ok: true, id };
  } catch (error) {
    return toError(error);
  }
}
