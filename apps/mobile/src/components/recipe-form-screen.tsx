import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Controller } from "react-hook-form";
import { AlertCircle, Sparkles } from "lucide-react-native";
import {
  Alert,
  Button,
  ImagePickerField,
  IngredientEditor,
  ServingsStepper,
  StepEditor,
  TagPicker,
  Text,
  TextField,
  announce,
  toStepEditorItems,
} from "@sverg84/kkds-mobile";
import {
  DEFAULT_SERVINGS,
  INGREDIENTS_DESCRIPTION,
  MINUTE_FIELDS,
  RECIPE_TAG_OPTIONS,
  TAGS_DESCRIPTION,
  fieldMessage,
  sortTags,
  useCreateRecipe,
  useRecipeForm,
  useUpdateRecipe,
  type RecipeSaveResult,
} from "@kk/client";
import {
  RECIPE_YIELD_LABEL_MAX_LENGTH,
  type ClientImageInput,
  type CreateRecipeInput,
  type IngredientFormEntry,
  type RecipeDTO,
  type RecipeTagLabel,
  type UpdateRecipeInput,
} from "@kk/shared";

import { renderExpoImage } from "@/components/expo-image";
import { nativeImageFormData, pickRecipeImage } from "@/lib/image";
import { resolveImageUrl } from "@/lib/api";

interface RecipeFormScreenProps {
  type: "create" | "update";
  initialRecipe?: RecipeDTO;
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";

/**
 * The recipe form on mobile: `useRecipeForm` from `@kk/client` (the same
 * behaviour as web) rendered with kkds-mobile, with photos from the camera
 * or library and saves through the REST API.
 */
export function RecipeFormScreen({
  type,
  initialRecipe,
}: RecipeFormScreenProps) {
  const router = useRouter();
  const createRecipe = useCreateRecipe();
  const updateRecipe = useUpdateRecipe();
  /** The JPEG file of each prepared photo, by its base64, for the upload. */
  const files = useRef(new Map<string, string>());
  const [previewUri, setPreviewUri] = useState<string | null | undefined>();

  const save = async (
    values: Record<string, unknown>,
  ): Promise<RecipeSaveResult> => {
    try {
      const { id } =
        type === "create"
          ? await createRecipe.mutateAsync(values as CreateRecipeInput)
          : await updateRecipe.mutateAsync(values as UpdateRecipeInput);
      return { ok: true, id };
    } catch (error) {
      return { ok: false, error: errorMessage(error) };
    }
  };

  const recipeForm = useRecipeForm({
    type,
    initialRecipe,
    // The callback reads the ref when a photo uploads, not while rendering.
    // oxlint-disable-next-line react/refs
    imageFormData: nativeImageFormData((image: ClientImageInput) =>
      files.current.get(image.encoded),
    ),
    save,
    onSaved: ({ id }) => {
      announce(type === "create" ? "Recipe created" : "Recipe saved");
      if (type === "create") router.replace(`/recipe/${id}`);
      else router.back();
    },
  });
  const { control, busy, drafting, preparingImage } = recipeForm;
  const disabled = busy || drafting;

  const pick = async (source: "library" | "camera") => {
    const ticket = recipeForm.beginImage();
    try {
      const result = await pickRecipeImage(source);
      if (!ticket.isCurrent()) return;
      if (result.status === "cancelled") return;
      if (result.status === "denied") {
        ticket.fail(result.message);
        return;
      }
      files.current.set(result.picked.image.encoded, result.picked.uri);
      setPreviewUri(result.picked.uri);
      ticket.set(result.picked.image);
    } catch {
      ticket.reject("Couldn't read that photo. Try another one.");
    } finally {
      ticket.done();
    }
  };

  const imageUri =
    previewUri === null
      ? null
      : (previewUri ?? resolveImageUrl(initialRecipe?.image?.src));

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        <ImagePickerField
          imageUri={imageUri}
          description="A photo of the finished dish."
          error={recipeForm.imageError}
          loading={preparingImage}
          disabled={disabled}
          onPickFromLibrary={() => pick("library")}
          onTakePhoto={() => pick("camera")}
          onRemove={() => {
            setPreviewUri(null);
            recipeForm.clearImage();
          }}
          renderImage={renderExpoImage}
        />

        {recipeForm.canFillFromPhoto ? (
          <View style={styles.stack}>
            <Button
              variant="outline"
              icon={Sparkles}
              loading={drafting}
              disabled={busy || preparingImage}
              onPress={() => void recipeForm.fillFromPhoto()}
            >
              {drafting ? "Reading your photo…" : "Fill in from photo"}
            </Button>
            <Text size="sm" tone="muted">
              KitchenKin drafts the recipe from your photo. You can change
              anything.
            </Text>
          </View>
        ) : null}

        {recipeForm.showsDraft ? (
          <View style={styles.stack}>
            <Alert
              icon={Sparkles}
              title="Filled in from your photo"
              description="Amounts, times and steps are estimates. Check them before you save."
            />
            {recipeForm.canUndoDraft ? (
              <Button
                variant="link"
                size="sm"
                disabled={disabled}
                onPress={recipeForm.undoPhotoDraft}
              >
                Undo
              </Button>
            ) : null}
          </View>
        ) : null}

        <Controller
          control={control}
          name="title"
          render={({ field, fieldState }) => (
            <TextField
              label="Recipe title"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldMessage("title", fieldState.error)}
              editable={!busy}
            />
          )}
        />
        <Controller
          control={control}
          name="description"
          render={({ field, fieldState }) => (
            <TextField
              label="Description"
              multiline
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldMessage("description", fieldState.error)}
              editable={!busy}
            />
          )}
        />
        {MINUTE_FIELDS.map(({ name, label, description }) => (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field, fieldState }) => (
              <TextField
                label={`${label} (minutes)`}
                description={description}
                keyboardType="number-pad"
                value={field.value == null ? "" : String(field.value)}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldMessage(name, fieldState.error)}
                editable={!busy}
              />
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
              disabled={busy}
            />
          )}
        />
        <Controller
          control={control}
          name="yieldLabel"
          render={({ field, fieldState }) => (
            <TextField
              label="Makes"
              optional
              description="For recipes counted in pieces or loaves."
              placeholder="24 cookies"
              maxLength={RECIPE_YIELD_LABEL_MAX_LENGTH}
              value={field.value ?? ""}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldMessage("yieldLabel", fieldState.error)}
              editable={!busy}
            />
          )}
        />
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
            <IngredientEditor<IngredientFormEntry>
              ingredients={field.value}
              onIngredientsChange={field.onChange}
              quantityField="amount"
              description={INGREDIENTS_DESCRIPTION}
              sections
              withNote
              withOptional
              reorderable
              getRowErrors={recipeForm.ingredientRowErrors}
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
              getRowErrors={recipeForm.stepRowErrors}
              reorderable
            />
          )}
        />

        {recipeForm.serverError ? (
          <Alert
            variant="destructive"
            icon={AlertCircle}
            title={
              type === "create"
                ? "Couldn't create the recipe"
                : "Couldn't save your changes"
            }
            description={recipeForm.serverError}
          />
        ) : null}

        <View style={styles.actions}>
          <Button
            variant="outline"
            disabled={busy}
            onPress={() => router.back()}
          >
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={recipeForm.submitDisabled}
            onPress={() => void recipeForm.submit()}
          >
            {type === "create" ? "Create recipe" : "Save changes"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 24, paddingBottom: 64 },
  stack: { gap: 8, alignItems: "flex-start" },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
});
