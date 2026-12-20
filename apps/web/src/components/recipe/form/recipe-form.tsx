"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Controller,
  useForm,
  useWatch,
  type FieldError as RhfFieldError,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Sparkles } from "lucide-react";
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
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  ServingsStepper,
  StepEditor,
  TagPicker,
  Textarea,
  fromIngredientEditorEntries,
  toIngredientEditorEntries,
  toStepEditorItems,
  useToast,
} from "@sverg84/kkds-react";
import {
  INGREDIENT_UNIT_OPTIONS,
  RECIPE_TAG_LABELS,
  RECIPE_YIELD_LABEL_MAX_LENGTH,
  apiErrorSchema,
  formatRecipeTagLabel,
  isRecipeImage,
  queryKeys,
  recipeDraftSchema,
  recipeFormSchema,
  type IngredientFormEntry,
  type RecipeDTO,
  type RecipeDraft,
  type RecipeFormData,
  type RecipeTagLabel,
} from "@kk/shared";
import { heicToJpeg } from "@/lib/heic-to-jpeg";

import { createRecipe, updateRecipe } from "@/lib/prisma/server-actions";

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
};

const MINUTE_FIELDS = [
  { name: "prepMinutes", label: "Prep time", description: "In minutes." },
  {
    name: "cookMinutes",
    label: "Cook time",
    description: "In minutes. Enter 0 if there's no cooking.",
  },
] as const;

/** A new, empty ingredient row. */
const emptyIngredient = (): RecipeDraft["ingredients"][number] => ({
  name: "",
  amount: "",
  unit: "",
  note: "",
  optional: false,
});

/**
 * A recipe's stored ingredients as editor rows: a section row before each
 * run of rows that share a section, and blank strings for missing parts.
 */
function toFormIngredients(
  ingredients: RecipeDTO["ingredients"],
): IngredientFormEntry[] {
  const rows = ingredients.map(
    ({ section, name, amount, unit, note, optional }) => ({
      section,
      name,
      amount: amount ?? "",
      unit: unit ?? "",
      note: note ?? "",
      optional,
    }),
  );
  // Rows have no `id` or `section` left, so they match the form schema.
  return toIngredientEditorEntries(rows) as IngredientFormEntry[];
}

function fieldMessage(name: string, error: RhfFieldError | undefined) {
  if (!error) return undefined;
  return FIELD_MESSAGES[name] ?? error.message;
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

/** Form fields a photo draft fills in, in the order they're set. */
const DRAFT_FIELDS = [
  "title",
  "description",
  "servings",
  "prepMinutes",
  "cookMinutes",
  "tags",
  "ingredients",
  "instructions",
] as const satisfies readonly (keyof RecipeDraft)[];

/** Rebuilds the form's base64 image as multipart form data for an API route. */
function encodedImageToFormData(
  image: NonNullable<RecipeFormData["image"]>,
): FormData {
  const bytes = Uint8Array.from(atob(image.encoded), (c) => c.charCodeAt(0));
  const body = new FormData();
  body.append(
    "image",
    new Blob([bytes], { type: image.fileType }),
    image.fileName,
  );
  return body;
}

/** Asks the server to draft a recipe from the photo. Throws with a message the user can read. */
async function fetchRecipeDraft(
  image: NonNullable<RecipeFormData["image"]>,
): Promise<RecipeDraft> {
  let resp: Response;
  try {
    resp = await fetch("/api/recipe-drafts", {
      method: "POST",
      body: encodedImageToFormData(image),
    });
  } catch {
    throw new Error("Couldn't reach KitchenKin. Check your connection and try again.");
  }
  const json: unknown = await resp.json().catch(() => null);
  if (!resp.ok) {
    const apiError = apiErrorSchema.safeParse(json);
    throw new Error(
      apiError.success
        ? apiError.data.error
        : `Couldn't read the photo (${resp.status}). Try again.`,
    );
  }
  const parsed = recipeDraftSchema.safeParse(
    (json as { draft?: unknown } | null)?.draft,
  );
  if (!parsed.success) {
    throw new Error("Couldn't read the photo. Try again, or fill in the recipe yourself.");
  }
  return parsed.data;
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
  /** True while a picked photo is being converted and encoded. */
  const [preparingImage, setPreparingImage] = useState(false);
  const [drafting, setDrafting] = useState(false);
  /** Whether the fields hold a photo draft, so the estimates notice shows. */
  const [showsDraft, setShowsDraft] = useState(false);
  /** Fields (and notice state) from just before the last photo draft, for Undo. */
  const [undoSnapshot, setUndoSnapshot] = useState<{
    values: Pick<RecipeFormData, (typeof DRAFT_FIELDS)[number]>;
    showsDraft: boolean;
  } | null>(null);
  /**
   * Bumped on every photo pick, so a conversion or draft request that
   * finishes after the user picked another photo is ignored.
   */
  const imageVersion = useRef(0);
  /** Set synchronously, so a submit can't start between renders. */
  const draftingRef = useRef(false);
  const preparingImageRef = useRef(false);

  const form = useForm({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: {
      type,
      ...(type === "update" ? { id: initialRecipe?.id } : null),
      image: undefined,
      tags: initialRecipe?.tags ?? [],
      title: initialRecipe?.title ?? "",
      description: initialRecipe?.description ?? "",
      prepMinutes: initialRecipe?.prepMinutes ?? "",
      cookMinutes: initialRecipe?.cookMinutes ?? "",
      servings: initialRecipe?.servings ?? DEFAULT_SERVINGS,
      yieldLabel: initialRecipe?.yieldLabel ?? "",
      instructions: initialRecipe?.instructions.length
        ? initialRecipe.instructions
        : [""],
      // Editor rows, section headings included. Rows need no id, so the
      // form holds exactly what the schema accepts.
      ingredients: initialRecipe?.ingredients.length
        ? toFormIngredients(initialRecipe.ingredients)
        : [emptyIngredient()],
    },
  });
  const { control, handleSubmit, getValues, setValue, trigger, formState } =
    form;
  const busy = formState.isSubmitting;
  const pickedImage = useWatch({ control, name: "image" });
  // The dropzone's `null` value means "no photo": on update, that removes
  // the recipe's existing photo, which the form fields can't express.
  const removingExistingImage =
    type === "update" && imageFile === null && !!initialRecipe?.image;

  function setPreparing(value: boolean) {
    preparingImageRef.current = value;
    setPreparingImage(value);
  }

  /** Drops a picked file the server wouldn't accept and says why. */
  function rejectImage(message: string) {
    setImageFile(undefined);
    setValue("image", undefined, { shouldDirty: true });
    setImageError(message);
  }

  const onImageChange = async (picked: File | null) => {
    const version = ++imageVersion.current;
    setImageError(undefined);
    // Drop the previous photo's data at once, so neither the draft request
    // nor a save can send it while the new photo is shown.
    setValue("image", undefined, { shouldDirty: true });
    if (!picked) {
      setImageFile(null);
      setPreparing(false);
      return;
    }
    setImageFile(picked);
    setPreparing(true);
    const isCurrent = () => version === imageVersion.current;
    try {
      let file: File;
      try {
        // The server's sharp build can't decode HEIC, so convert it to JPEG here.
        file = await heicToJpeg(picked);
      } catch {
        if (isCurrent()) {
          rejectImage(
            `Couldn't read ${picked.name}. Try a JPEG or PNG instead.`,
          );
        }
        return;
      }
      if (!isCurrent()) return;
      // The dropzone checks the contents too (KKDS 0.7.0), but this also
      // narrows to the types the server takes, after HEIC conversion.
      const head = await file
        .slice(0, 12)
        .arrayBuffer()
        .then((bytes) => new Uint8Array(bytes))
        .catch(() => new Uint8Array());
      if (!isCurrent()) return;
      if (!isRecipeImage(file.type, head)) {
        rejectImage(`${picked.name} isn't a PNG, JPEG, WebP or HEIC photo.`);
        return;
      }
      if (file !== picked) setImageFile(file);
      try {
        const encoded = await readFileAsBase64(file);
        if (!isCurrent()) return;
        setValue(
          "image",
          { fileName: file.name, fileType: file.type, encoded },
          { shouldDirty: true },
        );
      } catch {
        if (isCurrent()) {
          setImageError(`Couldn't read ${file.name}. Choose another photo.`);
        }
      }
    } finally {
      if (isCurrent()) setPreparing(false);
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

  async function fillFromPhoto() {
    const image = getValues("image");
    if (!image || preparingImageRef.current || draftingRef.current) return;
    const version = imageVersion.current;
    setImageError(undefined);
    draftingRef.current = true;
    setDrafting(true);
    try {
      const draft = await fetchRecipeDraft(image);
      // The user picked another photo meanwhile: this draft isn't for it.
      if (version !== imageVersion.current) return;
      // Taken now, not before the request, so Undo also keeps anything
      // typed while the photo was being read.
      const current = getValues();
      setUndoSnapshot({
        values: Object.fromEntries(
          DRAFT_FIELDS.map((name) => [name, current[name]]),
        ) as NonNullable<typeof undoSnapshot>["values"],
        showsDraft,
      });
      setShowsDraft(true);
      const values: RecipeDraft = {
        ...draft,
        ingredients: draft.ingredients.length
          ? draft.ingredients
          : [emptyIngredient()],
        instructions: draft.instructions.length ? draft.instructions : [""],
      };
      for (const name of DRAFT_FIELDS) {
        setValue(name, values[name], { shouldDirty: true });
      }
      // Show missing times and other gaps as errors now, not only on submit.
      void trigger([...DRAFT_FIELDS]);
    } catch (error) {
      if (version !== imageVersion.current) return;
      setImageError(
        error instanceof Error ? error.message : "Couldn't read the photo.",
      );
    } finally {
      draftingRef.current = false;
      setDrafting(false);
    }
  }

  function undoPhotoDraft() {
    if (!undoSnapshot) return;
    form.clearErrors([...DRAFT_FIELDS]);
    for (const name of DRAFT_FIELDS) {
      setValue(name, undoSnapshot.values[name], { shouldDirty: true });
    }
    // Restoring an earlier draft keeps its estimates notice.
    setShowsDraft(undoSnapshot.showsDraft);
    setUndoSnapshot(null);
  }

  async function uploadImage(image: NonNullable<RecipeFormData["image"]>) {
    const resp = await fetch("/api/image-upload", {
      method: "POST",
      body: encodedImageToFormData(image),
    });
    if (!resp.ok) {
      throw new Error(`Photo upload failed (${resp.status}). Try again.`);
    }
    return (await resp.json()) as { id: string; src: string };
  }

  const onSubmit = handleSubmit(async () => {
    setServerError(null);
    const { image, ...rest } = getSubmitValues();
    const values: Record<string, unknown> = { ...rest };
    // Stored rows carry their section; the editor's heading rows don't.
    if (Array.isArray(values.ingredients)) {
      values.ingredients = fromIngredientEditorEntries(
        values.ingredients as IngredientFormEntry[],
      );
    }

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
  const ingredientRowErrors = (_: IngredientFormEntry, index: number) => {
    const errors = formState.errors.ingredients;
    // Errors of either kind of row: section rows only have `title`.
    const row = (Array.isArray(errors) ? errors[index] : undefined) as
      | Partial<
          Record<
            "title" | "name" | "amount" | "unit" | "note",
            { message?: string }
          >
        >
      | undefined;
    if (!row) return undefined;
    return {
      title: row.title?.message,
      amount: row.amount?.message,
      unit: row.unit?.message,
      name: row.name ? "Enter the ingredient." : undefined,
      note: row.note?.message,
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
        <form
          noValidate
          onSubmit={(event) => {
            // Don't save while a draft could still overwrite the fields, or
            // before a newly picked photo is ready to upload.
            if (draftingRef.current || preparingImageRef.current) {
              event.preventDefault();
              return;
            }
            void onSubmit(event);
          }}
          className="flex flex-col gap-8"
        >
          <ImageDropzone
            value={imageFile}
            onValueChange={(file) => void onImageChange(file)}
            existingImageUrl={initialRecipe?.image?.src}
            accept={IMAGE_ACCEPT}
            maxSizeMb={IMAGE_MAX_MB}
            description={`PNG, JPG, WebP or HEIC, up to ${IMAGE_MAX_MB} MB.`}
            error={imageError}
            disabled={busy || drafting}
          />

          {type === "create" && pickedImage ? (
            <div className="flex flex-col items-start gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void fillFromPhoto()}
                loading={drafting}
                loadingText="Reading your photo…"
                disabled={busy || preparingImage}
                focusableWhenDisabled={true}
              >
                <Sparkles aria-hidden="true" />
                Fill in from photo
              </Button>
              <p className="text-sm text-muted-foreground">
                KitchenKin drafts the recipe from your photo. You can change
                anything.
              </p>
            </div>
          ) : null}

          {showsDraft ? (
            <Alert live="polite">
              <Sparkles aria-hidden="true" />
              <AlertTitle>Filled in from your photo</AlertTitle>
              <AlertDescription>
                <p>
                  Amounts, times and steps are estimates. Check them before you
                  save.
                </p>
                {undoSnapshot ? (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto px-0"
                    onClick={undoPhotoDraft}
                    disabled={busy || drafting}
                  >
                    Undo
                  </Button>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}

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

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {MINUTE_FIELDS.map(({ name, label, description }) => (
              <Controller
                key={name}
                control={control}
                name={name}
                render={({ field, fieldState }) => (
                  <Field invalid={fieldState.invalid}>
                    <FieldLabel>{label}</FieldLabel>
                    <InputGroup>
                      {/* Text, not type="number": a scroll wheel can't change it. */}
                      <FieldControl
                        render={<InputGroupInput inputMode="numeric" />}
                        {...field}
                        value={field.value ?? ""}
                        disabled={busy}
                      />
                      <InputGroupAddon align="inline-end">
                        <InputGroupText aria-hidden="true">min</InputGroupText>
                      </InputGroupAddon>
                    </InputGroup>
                    <FieldDescription>{description}</FieldDescription>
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
            <Controller
              control={control}
              name="yieldLabel"
              render={({ field, fieldState }) => (
                <Field invalid={fieldState.invalid}>
                  <FieldLabel>Makes</FieldLabel>
                  <FieldControl
                    render={<Input maxLength={RECIPE_YIELD_LABEL_MAX_LENGTH} />}
                    {...field}
                    value={field.value ?? ""}
                    placeholder="24 cookies"
                    disabled={busy}
                  />
                  <FieldDescription>
                    Optional, for recipes counted in pieces or loaves.
                  </FieldDescription>
                  <FieldError>
                    {fieldMessage("yieldLabel", fieldState.error)}
                  </FieldError>
                </Field>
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
                // Rows keep the schema's `amount` field, new ones included.
                quantityField="amount"
                onIngredientsChange={field.onChange}
                unitOptions={INGREDIENT_UNIT_OPTIONS}
                description="Amounts can be whole numbers, fractions (1/2), mixed numbers (2 1/2), decimals or ranges (2-3). Leave the amount empty for things like salt to taste."
                sections={true}
                withNote={true}
                withOptional={true}
                reorderable={true}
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
                reorderable={true}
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
                drafting ||
                preparingImage ||
                (type === "update" &&
                  !formState.isDirty &&
                  !removingExistingImage)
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
