import { describe, expect, it } from "bun:test";
import { act, renderHook, waitFor } from "@testing-library/react";

import { useRecipeForm, type RecipeSaveResult } from "./use-recipe-form";
import { createWrapper, fakeApiClient, recipe } from "../test-utils";

const IMAGE = {
  encoded: "aGVsbG8=",
  fileName: "dish.jpg",
  fileType: "image/jpeg",
};
const DRAFT = {
  title: "Leek soup",
  description: "Silky and green.",
  servings: 2,
  prepMinutes: 10,
  cookMinutes: 25,
  tags: ["Soup"],
  ingredients: [
    { name: "leeks", amount: "2", unit: "", note: "", optional: false },
  ],
  instructions: ["Sweat the leeks.", "Simmer and blend."],
};

function setup(
  type: "create" | "update",
  save: (values: Record<string, unknown>) => Promise<RecipeSaveResult>,
  routes: Parameters<typeof fakeApiClient>[0] = {},
) {
  const api = fakeApiClient({
    "POST /api/recipe-drafts": () => ({ draft: DRAFT }),
    "POST /api/image-upload": () => ({
      id: "new",
      src: "https://cdn.example/new.webp",
    }),
    ...routes,
  });
  const { Wrapper } = createWrapper({ apiClient: api.client });
  const saved: unknown[] = [];
  const hook = renderHook(
    () =>
      useRecipeForm({
        type,
        initialRecipe: type === "update" ? recipe() : undefined,
        imageFormData: () => new FormData(),
        save,
        onSaved: (result) => {
          saved.push(result);
        },
      }),
    { wrapper: Wrapper },
  );
  return { ...hook, api, saved };
}

describe("useRecipeForm", () => {
  it("fills in from a photo and undoes it", async () => {
    const { result } = setup("create", async () => ({ ok: true, id: "x" }));
    await act(async () => {
      const ticket = result.current.beginImage();
      ticket.set(IMAGE);
      ticket.done();
    });
    expect(result.current.canFillFromPhoto).toBe(true);
    await act(() => result.current.fillFromPhoto());
    expect(result.current.form.getValues("title")).toBe("Leek soup");
    expect(result.current.showsDraft).toBe(true);
    expect(result.current.canUndoDraft).toBe(true);
    act(() => result.current.undoPhotoDraft());
    expect(result.current.form.getValues("title")).toBe("");
    expect(result.current.showsDraft).toBe(false);
  });

  it("ignores a photo that was replaced while it was being prepared", async () => {
    const { result } = setup("create", async () => ({ ok: true, id: "x" }));
    await act(async () => {
      const first = result.current.beginImage();
      const second = result.current.beginImage();
      first.set({ ...IMAGE, fileName: "old.jpg" });
      first.done();
      second.set(IMAGE);
      second.done();
    });
    expect(result.current.form.getValues("image")?.fileName).toBe("dish.jpg");
    expect(result.current.preparingImage).toBe(false);
  });

  it("creates with every field, the uploaded photo, and stored ingredient sections", async () => {
    let sent: Record<string, unknown> = {};
    const { result, saved } = setup("create", async (values) => {
      sent = values;
      return { ok: true, id: "created" };
    });
    await act(async () => {
      const ticket = result.current.beginImage();
      ticket.set(IMAGE);
      ticket.done();
    });
    await act(() => result.current.fillFromPhoto());
    act(() => {
      result.current.form.setValue("ingredients", [
        { kind: "section", title: "Soup" },
        { name: "leeks", amount: "2", unit: "", note: "", optional: false },
      ] as never);
    });
    await act(() => result.current.submit());
    expect(sent.image).toEqual({
      id: "new",
      src: "https://cdn.example/new.webp",
    });
    expect((sent.ingredients as { section: string | null }[])[0]?.section).toBe(
      "Soup",
    );
    expect(saved).toEqual([
      { id: "created", title: "Leek soup", type: "create" },
    ]);
  });

  it("updates only what changed, and removes the stored photo", async () => {
    let sent: Record<string, unknown> = {};
    const { result } = setup("update", async (values) => {
      sent = values;
      return { ok: true, id: values.id as string };
    });
    expect(result.current.submitDisabled).toBe(true);
    act(() => {
      result.current.form.setValue("title", "Better carbonara", {
        shouldDirty: true,
      });
      result.current.clearImage();
    });
    expect(result.current.removingExistingImage).toBe(true);
    await act(() => result.current.submit());
    expect(sent).toEqual({
      title: "Better carbonara",
      id: recipe().id,
      image: null,
    });
  });

  it("shows the save error and keeps the form", async () => {
    const { result, saved } = setup("update", async () => ({
      ok: false,
      error: "Not your recipe.",
    }));
    act(() =>
      result.current.form.setValue("title", "Mine now", { shouldDirty: true }),
    );
    await act(() => result.current.submit());
    await waitFor(() =>
      expect(result.current.serverError).toBe("Not your recipe."),
    );
    expect(saved).toEqual([]);
  });

  it("reports validation errors per editor row", async () => {
    const { result } = setup("create", async () => ({ ok: true, id: "x" }));
    act(() => result.current.form.setValue("title", "Toast"));
    await act(() => result.current.submit());
    expect(result.current.stepRowErrors(undefined, 0)).toEqual({
      instruction: "Write this step, or remove it.",
    });
    expect(result.current.ingredientRowErrors({} as never, 0)?.name).toBe(
      "Enter the ingredient.",
    );
  });
});
