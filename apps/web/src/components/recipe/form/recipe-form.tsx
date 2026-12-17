"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type FieldError as RhfFieldError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  ImageDropzone,
  IngredientEditor,
  Input,
  ServingsStepper,
  StepEditor,
  TagPicker,
  Textarea,
  ingredientQuantity,
  toStepEditorItems,
  useToast,
  type IngredientEditorItem,
} from "@sverg84/kkds-react";
import {
  RECIPE_TAG_LABELS,
  formatRecipeTagLabel,
  queryKeys,
  recipeFormSchema,
  type IngredientInput,
  type RecipeDTO,
  type RecipeFormData,
  type RecipeTagLabel,
} from "@kk/shared";
import { heicToJpeg } from "@/lib/heic-to-jpeg";

import { createRecipe, updateRecipe } from "@/lib/prisma/server-actions";

/** Offered as autocomplete on each ingredient's Unit field. */
const UNIT_OPTIONS = [
  // Capacity
  "cup",
  "fl oz",
  "L",
  "mL",
  "tbsp",
  "tsp",
  // Mass
  "g",
  "kg",
  "mg",
  "oz",
  "lb",
] as const;

const TAG_OPTIONS = RECIPE_TAG_LABELS.map((tag) => ({
  value: tag,
  label: formatRecipeTagLabel(tag),
}));

const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp,.heic,.heif";
/** Uploads go through a Vercel Function, whose request body limit is 4.5 MB. */
const IMAGE_MAX_MB = 4;

const DEFAULT_SERVINGS = 4;

/** Plain-language messages for the shared schema's generic Zod errors. */
const FIELD_MESSAGES: Record<string, string> = {
  title: "Enter a title.",
  description: "Enter a short description.",
  prepTime: "Enter minutes, for example “15 min”.",
  cookTime: "Enter minutes, for example “30 min”.",
};

function fieldMessage(name: string, error: RhfFieldError | undefined) {
  if (!error) return undefined;
  return FIELD_MESSAGES[name] ?? error.message;
}

function toIngredientInput(item: IngredientEditorItem): IngredientInput {
  return {
    name: item.name,
    amount: ingredientQuantity(item) ?? "",
    unit: item.unit ?? "",
  };
}

/** True when a react-hook-form dirtyFields entry has any dirty leaf. */
function isDirtyEntry(entry: unknown): boolean {
  if (typeof entry === "boolean") return entry;
  if (Array.isArray(entry)) return entry.some(isDirtyEntry);
  if (entry && typeof entry === "object") {
    return Object.values(entry).some(isDirtyEntry);
  }
  return false;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      // Drop the "data:<type>;base64," prefix.
      resolve(String(reader.result).split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface RecipeFormProps {
  initialRecipe: RecipeDTO | undefined;
  type: "create" | "update";
}

export function RecipeForm({ initialRecipe, type }: Readonly<RecipeFormProps>) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [serverError, setServerError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null | undefined>();
  const [imageError, setImageError] = useState<string | undefined>();

  const form = useForm({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: {
      type,
      ...(type === "update" ? { id: initialRecipe?.id } : null),
      image: undefined,
      tags: initialRecipe?.tags ?? [],
      title: initialRecipe?.title ?? "",
      description: initialRecipe?.description ?? "",
      prepTime: initialRecipe?.prepTime ?? "",
      cookTime: initialRecipe?.cookTime ?? "",
      servings: initialRecipe?.servings ?? DEFAULT_SERVINGS,
      instructions: initialRecipe?.instructions.length
        ? initialRecipe.instructions
        : [""],
      // Rows need no id, so the form holds exactly what the schema accepts.
      ingredients: initialRecipe?.ingredients.length
        ? initialRecipe.ingredients.map(({ name, amount, unit }) => ({
            name,
            amount,
            unit,
          }))
        : [{ name: "", amount: "", unit: "" }],
    },
  });
  const { control, handleSubmit, getValues, setValue, formState } = form;
  const busy = formState.isSubmitting;
  // The dropzone's `null` value means "no photo": on update, that removes
  // the recipe's existing photo, which the form fields can't express.
  const removingExistingImage =
    type === "update" && imageFile === null && !!initialRecipe?.image;

  const onImageChange = async (picked: File | null) => {
    setImageError(undefined);
    if (!picked) {
      setImageFile(null);
      setValue("image", undefined, { shouldDirty: true });
      return;
    }
    setImageFile(picked);
    let file: File;
    try {
      // The server's sharp build can't decode HEIC, so convert it to JPEG here.
      file = await heicToJpeg(picked);
    } catch {
      setImageError(
        `Couldn't read ${picked.name}. Try a JPEG or PNG instead.`,
      );
      return;
    }
    if (file !== picked) setImageFile(file);
    try {
      setValue(
        "image",
        {
          fileName: file.name,
          fileType: file.type,
          encoded: await readFileAsBase64(file),
        },
        { shouldDirty: true },
      );
    } catch {
      setImageError(`Couldn't read ${file.name}. Choose another photo.`);
    }
  };

  /** Create sends every field; update sends only what changed. */
  function getSubmitValues(): Record<string, unknown> & {
    image?: RecipeFormData["image"];
  } {
    const { type: _type, ...values } = getValues();
    if (type === "create") {
      return values;
    }
    const dirty: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(formState.dirtyFields)) {
      if (key !== "type" && isDirtyEntry(entry)) {
        dirty[key] = values[key as keyof typeof values];
      }
    }
    return dirty;
  }

  async function uploadImage(image: NonNullable<RecipeFormData["image"]>) {
    const bytes = Uint8Array.from(atob(image.encoded), (c) => c.charCodeAt(0));
    const body = new FormData();
    body.append("image", new Blob([bytes], { type: image.fileType }), image.fileName);

    const resp = await fetch("/api/image-upload", { method: "POST", body });
    if (!resp.ok) {
      throw new Error(`Photo upload failed (${resp.status}). Try again.`);
    }
    return (await resp.json()) as { id: string; src: string };
  }

  const onSubmit = handleSubmit(async () => {
    setServerError(null);
    const { image, ...rest } = getSubmitValues();
    const values: Record<string, unknown> = { ...rest };

    if (type === "update") {
      values.id = initialRecipe!.id;
    }

    if (removingExistingImage) {
      values.image = null;
    } else if (image) {
      try {
        values.image = await uploadImage(image);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Photo upload failed.";
        setImageError(message);
        setServerError(message);
        return;
      }
    }

    const result =
      type === "create"
        ? await createRecipe(values)
        : await updateRecipe(values);

    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    await queryClient.invalidateQueries({ queryKey: queryKeys.recipes.all });
    toast.add({
      title: type === "create" ? "Recipe created" : "Recipe saved",
      description: getValues("title"),
    });
    router.push(`/recipe/${result.id}`);
  });

  /** Row messages for IngredientEditor, shown under the row and linked to the field. */
  const ingredientRowErrors = (item: IngredientEditorItem, index: number) => {
    const errors = formState.errors.ingredients;
    const row = Array.isArray(errors) ? errors[index] : undefined;
    if (!row) return undefined;
    return {
      amount: row.amount
        ? ingredientQuantity(item)
          ? row.amount.message
          : "Enter an amount."
        : undefined,
      unit: row.unit ? "Enter a unit." : undefined,
      name: row.name ? "Enter the ingredient." : undefined,
    };
  };

  const stepRowErrors = (_: unknown, index: number) => {
    const errors = formState.errors.instructions;
    return Array.isArray(errors) && errors[index]
      ? { instruction: "Write this step, or remove it." }
      : undefined;
  };

  return (
    <Card>
      <CardContent>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-8">
          <ImageDropzone
            value={imageFile}
            onValueChange={(file) => void onImageChange(file)}
            existingImageUrl={initialRecipe?.image?.src}
            accept={IMAGE_ACCEPT}
            maxSizeMb={IMAGE_MAX_MB}
            description={`PNG, JPG, WebP or HEIC, up to ${IMAGE_MAX_MB} MB.`}
            error={imageError}
            disabled={busy}
          />

          <Controller
            control={control}
            name="title"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid}>
                <FieldLabel>Recipe title</FieldLabel>
                <FieldControl render={<Input />} {...field} disabled={busy} />
                <FieldError>{fieldMessage("title", fieldState.error)}</FieldError>
              </Field>
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field, fieldState }) => (
              <Field invalid={fieldState.invalid}>
                <FieldLabel>Description</FieldLabel>
                <FieldControl
                  render={<Textarea rows={3} />}
                  {...field}
                  disabled={busy}
                />
                <FieldError>
                  {fieldMessage("description", fieldState.error)}
                </FieldError>
              </Field>
            )}
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {(["prepTime", "cookTime"] as const).map((name) => (
              <Controller
                key={name}
                control={control}
                name={name}
                render={({ field, fieldState }) => (
                  <Field invalid={fieldState.invalid}>
                    <FieldLabel>
                      {name === "prepTime" ? "Prep time" : "Cook time"}
                    </FieldLabel>
                    <FieldControl
                      render={<Input />}
                      {...field}
                      disabled={busy}
                      placeholder={name === "prepTime" ? "15 min" : "30 min"}
                    />
                    <FieldDescription>In minutes.</FieldDescription>
                    <FieldError>{fieldMessage(name, fieldState.error)}</FieldError>
                  </Field>
                )}
              />
            ))}
            <Controller
              control={control}
              name="servings"
              render={({ field }) => (
                <ServingsStepper
                  value={Number(field.value) || DEFAULT_SERVINGS}
                  onValueChange={field.onChange}
                  min={1}
                  max={100}
                  name={field.name}
                  disabled={busy}
                />
              )}
            />
          </div>

          <Controller
            control={control}
            name="tags"
            render={({ field }) => (
              <TagPicker
                legend="Tags"
                description="Optional. Leave empty and KitchenKin will suggest tags when you save."
                options={TAG_OPTIONS}
                value={field.value}
                onValueChange={(next) =>
                  field.onChange(
                    (next as RecipeTagLabel[]).toSorted((a, b) =>
                      a.localeCompare(b),
                    ),
                  )
                }
                disabled={busy}
              />
            )}
          />

          <Controller
            control={control}
            name="ingredients"
            render={({ field }) => (
              <IngredientEditor
                ingredients={field.value}
                // New rows arrive as `quantity`; the schema wants `amount` only.
                onIngredientsChange={(items) =>
                  field.onChange(items.map(toIngredientInput))
                }
                unitOptions={UNIT_OPTIONS}
                description="Amounts can be whole numbers, fractions (1/2), mixed numbers (2 1/2) or decimals."
                getRowErrors={ingredientRowErrors}
              />
            )}
          />

          <Controller
            control={control}
            name="instructions"
            render={({ field }) => (
              <StepEditor
                steps={toStepEditorItems(field.value)}
                onStepsChange={(items) =>
                  field.onChange(items.map((item) => item.instruction))
                }
                getRowErrors={stepRowErrors}
              />
            )}
          />

          {serverError ? (
            <Alert variant="destructive" live="assertive">
              <AlertCircle aria-hidden="true" />
              <AlertTitle>
                {type === "create"
                  ? "Couldn't create the recipe"
                  : "Couldn't save your changes"}
              </AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => router.back()}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={busy}
              loadingText={type === "create" ? "Creating…" : "Saving…"}
              disabled={
                type === "update" &&
                !formState.isDirty &&
                !removingExistingImage
              }
              focusableWhenDisabled={true}
            >
              {type === "create" ? "Create recipe" : "Save changes"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
