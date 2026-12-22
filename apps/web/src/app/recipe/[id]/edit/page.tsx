import { auth } from "@/auth";
import { signInHref } from "@/lib/auth/return-path";
import { RecipeFormWrapper } from "@/components/recipe/form/recipe-form-wrapper";
import { getRecipeById } from "@kk/domain";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { RecipeFormFallback } from "@/components/suspense-fallbacks/recipe-form-fallback";

export default function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<RecipeFormFallback formMode="update" />}>
      <EditRecipePageContent params={params} />
    </Suspense>
  );
}

async function EditRecipePageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const { id } = await params;

  if (!session?.user) {
    redirect(signInHref("/login", `/recipe/${id}/edit`));
  }

  const recipe = await getRecipeById(id);

  if (!recipe) {
    notFound();
  }

  if (recipe.author.id !== session.user.id) {
    redirect(`/recipe/${id}`);
  }

  return (
    <RecipeFormWrapper formMode="update" initialRecipe={recipe} />
  );
}
