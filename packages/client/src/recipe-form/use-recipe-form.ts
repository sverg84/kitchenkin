import { useCallback, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  queryKeys,
  recipeFormSchema,
  type ClientImageInput,
  type IngredientFormEntry,
  type RecipeDTO,
  type RecipeFormData,
} from "@kk/shared";
import { fromIngredientEditorEntries } from "@sverg84/kkds-common";

import { useKkClient } from "../context";
import {
  draftRecipeFromPhoto,
  uploadRecipeImage,
  type ImageFormDataBuilder,
} from "../uploads";
import {
  DRAFT_FIELDS,
  draftFormValues,
  isDirtyEntry,
  recipeFormDefaults,
  type DraftField,
  type RecipeFormValues,
} from "./helpers";

/** What saving returned: the recipe's id, or a message for the user. */
export type RecipeSaveResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export interface UseRecipeFormOptions {
  type: "create" | "update";
  initialRecipe?: RecipeDTO;
  /** Builds the multipart body for the picked image (see `blobImageFormData`). */
  imageFormData: ImageFormDataBuilder;
  /**
   * Saves the recipe: the create or update input, with the image already
   * uploaded. Web calls its Server Actions; mobile posts to the REST API.
   */
  save: (values: Record<string, unknown>) => Promise<RecipeSaveResult>;
  /** After a successful save (caches are already invalidated): navigate, toast. */
  onSaved?: (result: {
    id: string;
    title: string;
    type: "create" | "update";
  }) => void | Promise<void>;
}

/**
 * One picked photo being prepared (converted, checked, encoded). A newer
 * pick makes older tickets stale, so their results are dropped.
 */
export interface RecipeImageTicket {
  isCurrent: () => boolean;
  /** The photo is ready: it goes in the form and becomes the one to upload. */
  set: (image: ClientImageInput) => void;
  /** The photo can't be used: it's dropped and `message` is shown. */
  reject: (message: string) => void;
  /** Shows `message` but keeps whatever the form holds. */
  fail: (message: string) => void;
  /** Ends the preparing state (call it in `finally`). */
  done: () => void;
}

interface UndoSnapshot {
  values: Pick<RecipeFormValues, DraftField>;
  showsDraft: boolean;
}

/**
 * The recipe form's behaviour, for web and mobile: react-hook-form with the
 * shared schema, picked-photo handling, Fill in from photo with Undo, and
 * saving (upload the photo, send only changed fields on update, refresh the
 * recipe caches). Each app renders the fields with its own KKDS package.
 */
export function useRecipeForm({
  type,
  initialRecipe,
  imageFormData,
  save,
  onSaved,
}: UseRecipeFormOptions) {
  const { apiClient } = useKkClient();
  const queryClient = useQueryClient();

  const [serverError, setServerError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | undefined>();
  /** True once the user removed the photo (on update, that deletes the stored one). */
  const [imageRemoved, setImageRemoved] = useState(false);
  /** True while a picked photo is being converted and encoded. */
  const [preparingImage, setPreparingImage] = useState(false);
  const [drafting, setDrafting] = useState(false);
  /** Whether the fields hold a photo draft, so the estimates notice shows. */
  const [showsDraft, setShowsDraft] = useState(false);
  /** Fields (and notice state) from just before the last photo draft, for Undo. */
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  /** Bumped on every pick, so work for an older photo is ignored. */
  const imageVersion = useRef(0);
  /** Set synchronously, so a submit can't start between renders. */
  const draftingRef = useRef(false);
  const preparingImageRef = useRef(false);

  const form = useForm<RecipeFormValues, unknown, RecipeFormData>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: recipeFormDefaults(type, initialRecipe),
  });
  const { control, getValues, setValue, trigger, formState } = form;
  const busy = formState.isSubmitting;
  const pickedImage = useWatch({ control, name: "image" });
  const removingExistingImage =
    type === "update" && imageRemoved && !!initialRecipe?.image;

  const setPreparing = (value: boolean) => {
    preparingImageRef.current = value;
    setPreparingImage(value);
  };

  /**
   * Starts handling a newly picked photo. The previous photo's data is
   * dropped at once, so neither a draft request nor a save can send it.
   */
  const beginImage = (): RecipeImageTicket => {
    const version = ++imageVersion.current;
    setImageError(undefined);
    setImageRemoved(false);
    setValue("image", undefined, { shouldDirty: true });
    setPreparing(true);
    const isCurrent = () => version === imageVersion.current;
    return {
      isCurrent,
      set: (image) => {
        if (isCurrent()) setValue("image", image, { shouldDirty: true });
      },
      reject: (message) => {
        if (!isCurrent()) return;
        setValue("image", undefined, { shouldDirty: true });
        setImageError(message);
      },
      fail: (message) => {
        if (isCurrent()) setImageError(message);
      },
      done: () => {
        if (isCurrent()) setPreparing(false);
      },
    };
  };

  /** The user removed the photo. */
  const clearImage = () => {
    imageVersion.current++;
    setImageError(undefined);
    setImageRemoved(true);
    setPreparing(false);
    setValue("image", undefined, { shouldDirty: true });
  };

  /** Create sends every field; update sends only what changed. */
  const getSubmitValues = (): Record<string, unknown> => {
    const { type: _type, ...values } = getValues();
    if (type === "create") return values;
    const dirty: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(formState.dirtyFields)) {
      if (key !== "type" && isDirtyEntry(entry)) {
        dirty[key] = values[key as keyof typeof values];
      }
    }
    return dirty;
  };

  const fillFromPhoto = async () => {
    const image = getValues("image");
    if (!image || preparingImageRef.current || draftingRef.current) return;
    const version = imageVersion.current;
    setImageError(undefined);
    draftingRef.current = true;
    setDrafting(true);
    try {
      const draft = await draftRecipeFromPhoto(apiClient, imageFormData(image));
      // The user picked another photo meanwhile: this draft isn't for it.
      if (version !== imageVersion.current) return;
      // Taken now, not before the request, so Undo also keeps anything typed
      // while the photo was being read.
      const current = getValues();
      setUndoSnapshot({
        values: Object.fromEntries(
          DRAFT_FIELDS.map((name) => [name, current[name]]),
        ) as UndoSnapshot["values"],
        showsDraft,
      });
      setShowsDraft(true);
      const values = draftFormValues(draft);
      for (const name of DRAFT_FIELDS) {
        setValue(name, values[name] as never, { shouldDirty: true });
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
  };

  const undoPhotoDraft = () => {
    if (!undoSnapshot) return;
    form.clearErrors([...DRAFT_FIELDS]);
    for (const name of DRAFT_FIELDS) {
      setValue(name, undoSnapshot.values[name] as never, { shouldDirty: true });
    }
    // Restoring an earlier draft keeps its estimates notice.
    setShowsDraft(undoSnapshot.showsDraft);
    setUndoSnapshot(null);
  };

  const handleValidSubmit = form.handleSubmit(async () => {
    setServerError(null);
    const { image, ...rest } = getSubmitValues() as {
      image?: ClientImageInput;
    };
    const values: Record<string, unknown> = { ...rest };
    // Stored rows carry their section; the editor's heading rows don't.
    if (Array.isArray(values.ingredients)) {
      values.ingredients = fromIngredientEditorEntries(
        values.ingredients as IngredientFormEntry[],
      );
    }
    if (type === "update") values.id = initialRecipe!.id;

    if (removingExistingImage) {
      values.image = null;
    } else if (image) {
      try {
        values.image = await uploadRecipeImage(apiClient, imageFormData(image));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Photo upload failed.";
        setImageError(message);
        setServerError(message);
        return;
      }
    }

    let result: RecipeSaveResult;
    try {
      result = await save(values);
    } catch (error) {
      result = {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong. Try again.",
      };
    }
    if (!result.ok) {
      setServerError(result.error);
      return;
    }

    await queryClient.invalidateQueries({ queryKey: queryKeys.recipes.all });
    await onSaved?.({ id: result.id, title: getValues("title"), type });
  });

  /** Validates and saves. Ignored while a draft or a picked photo is still being prepared. */
  const submit = useCallback(
    async (event?: { preventDefault?: () => void }) => {
      if (draftingRef.current || preparingImageRef.current) {
        event?.preventDefault?.();
        return;
      }
      await handleValidSubmit(event as never);
    },
    [handleValidSubmit],
  );

  /** Row messages for IngredientEditor, keyed by field. */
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

  /** Row messages for StepEditor. */
  const stepRowErrors = (_: unknown, index: number) => {
    const errors = formState.errors.instructions;
    return Array.isArray(errors) && errors[index]
      ? { instruction: "Write this step, or remove it." }
      : undefined;
  };

  return {
    form,
    control,
    busy,
    drafting,
    preparingImage,
    showsDraft,
    canUndoDraft: undoSnapshot !== null,
    imageError,
    serverError,
    pickedImage,
    removingExistingImage,
    /** Whether "Fill in from photo" applies: a new recipe with a picked photo. */
    canFillFromPhoto: type === "create" && Boolean(pickedImage),
    /** Saving is pointless: still preparing, or an update with nothing changed. */
    submitDisabled:
      drafting ||
      preparingImage ||
      (type === "update" && !formState.isDirty && !removingExistingImage),
    beginImage,
    clearImage,
    fillFromPhoto,
    undoPhotoDraft,
    submit,
    ingredientRowErrors,
    stepRowErrors,
  };
}

export type RecipeFormController = ReturnType<typeof useRecipeForm>;
