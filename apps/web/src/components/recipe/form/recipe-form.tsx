"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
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
  toStepEditorItems,
  useToast,
} from "@sverg84/kkds-web";
import {
  DEFAULT_SERVINGS,
  INGREDIENTS_DESCRIPTION,
  MINUTE_FIELDS,
  RECIPE_IMAGE_MAX_MB,
  RECIPE_TAG_OPTIONS,
  TAGS_DESCRIPTION,
  blobImageFormData,
  fieldMessage,
  sortTags,
  useRecipeForm,
} from "@kk/client";
import {
  INGREDIENT_UNIT_OPTIONS,
  RECIPE_YIELD_LABEL_MAX_LENGTH,
  isRecipeImage,
  type RecipeDTO,
  type RecipeTagLabel,
} from "@kk/shared";
import { heicToJpeg } from "@/lib/heic-to-jpeg";

import { createRecipe, updateRecipe } from "@/lib/prisma/server-actions";

const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp,.heic,.heif";
const IMAGE_MAX_MB = RECIPE_IMAGE_MAX_MB;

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

/**
 * The recipe form on web. Its behaviour (validation, photo drafts with
 * Undo, upload, dirty-only updates) is `useRecipeForm` from `@kk/client`,
 * shared with the mobile app; this file owns the markup and the browser's
 * file handling (HEIC conversion, FileReader).
 */
export function RecipeForm({ initialRecipe, type }: Readonly<RecipeFormProps>) {
  const router = useRouter();
  const toast = useToast();
  /** The File shown in the dropzone; `null` means the photo was removed. */
  const [imageFile, setImageFile] = useState<File | null | undefined>();

  const recipeForm = useRecipeForm({
    type,
    initialRecipe,
    imageFormData: blobImageFormData,
    save: (values) =>
      type === "create" ? createRecipe(values) : updateRecipe(values),
    onSaved: ({ id, title }) => {
      toast.add({
        title: type === "create" ? "Recipe created" : "Recipe saved",
        description: title,
      });
      router.push(`/recipe/${id}`);
    },
  });
  const {
    control,
    busy,
    drafting,
    preparingImage,
    showsDraft,
    canUndoDraft,
    imageError,
    serverError,
    canFillFromPhoto,
    submitDisabled,
    fillFromPhoto,
    undoPhotoDraft,
    submit,
    ingredientRowErrors,
    stepRowErrors,
  } = recipeForm;

  const onImageChange = async (picked: File | null) => {
    if (!picked) {
      setImageFile(null);
      recipeForm.clearImage();
      return;
    }
    const ticket = recipeForm.beginImage();
    setImageFile(picked);
    const reject = (message: string) => {
      if (!ticket.isCurrent()) return;
      setImageFile(undefined);
      ticket.reject(message);
    };
    try {
      let file: File;
      try {
        // The server's sharp build can't decode HEIC, so convert it to JPEG here.
        file = await heicToJpeg(picked);
      } catch {
        reject(`Couldn't read ${picked.name}. Try a JPEG or PNG instead.`);
        return;
      }
      if (!ticket.isCurrent()) return;
      // The dropzone checks the contents too, but this also narrows to the
      // types the server takes, after HEIC conversion.
      const head = await file
        .slice(0, 12)
        .arrayBuffer()
        .then((bytes) => new Uint8Array(bytes))
        .catch(() => new Uint8Array());
      if (!ticket.isCurrent()) return;
      if (!isRecipeImage(file.type, head)) {
        reject(`${picked.name} isn't a PNG, JPEG, WebP or HEIC photo.`);
        return;
      }
      if (file !== picked) setImageFile(file);
      try {
        const encoded = await readFileAsBase64(file);
        ticket.set({ fileName: file.name, fileType: file.type, encoded });
      } catch {
        ticket.fail(`Couldn't read ${file.name}. Choose another photo.`);
      }
    } finally {
      ticket.done();
    }
  };

  return (
    <Card>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            // Ignored while a draft could still overwrite the fields, or
            // before a newly picked photo is ready to upload.
            void submit(event);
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

          {canFillFromPhoto ? (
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
                {canUndoDraft ? (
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
                <FieldError>
                  {fieldMessage("title", fieldState.error)}
                </FieldError>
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
                    <FieldError>
                      {fieldMessage(name, fieldState.error)}
                    </FieldError>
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
                description={TAGS_DESCRIPTION}
                options={RECIPE_TAG_OPTIONS}
                value={field.value}
                onValueChange={(next) =>
                  field.onChange(sortTags(next as RecipeTagLabel[]))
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
                description={INGREDIENTS_DESCRIPTION}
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
              disabled={submitDisabled}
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
