import { screen, userEvent, waitFor } from "@testing-library/react-native";

import { RecipeFormScreen } from "@/components/recipe-form-screen";
import { pickRecipeImage } from "@/lib/image";
import { fakeApi, recipe, renderScreen } from "./render";
import { mocks } from "./mocks";

const PICKED = {
  status: "picked" as const,
  picked: {
    uri: "file:///tmp/dish.jpg",
    image: {
      encoded: "aGVsbG8=",
      fileName: "dish.jpg",
      fileType: "image/jpeg",
    },
  },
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

describe("RecipeFormScreen", () => {
  it("shows what's missing instead of saving", async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeApi({});
    await renderScreen(<RecipeFormScreen type="create" />, client);
    await user.press(screen.getByRole("button", { name: "Create recipe" }));
    expect(await screen.findByText("Enter a title.")).toBeOnTheScreen();
    expect(
      screen.getByText("Write this step, or remove it."),
    ).toBeOnTheScreen();
    expect(calls).toEqual([]);
  });

  it("fills in from a photo, undoes it, and creates the recipe", async () => {
    const user = userEvent.setup();
    jest.mocked(pickRecipeImage).mockResolvedValue(PICKED);
    const { client, calls } = fakeApi({
      "POST /api/recipe-drafts": () => ({ draft: DRAFT }),
      "POST /api/image-upload": () => ({
        id: "img",
        src: "https://cdn.example/img.webp",
      }),
      "POST /api/recipes": () => ({ id: "new-recipe" }),
    });
    await renderScreen(<RecipeFormScreen type="create" />, client);

    await user.press(
      screen.getByRole("button", { name: "Choose photo from library" }),
    );
    await user.press(
      await screen.findByRole("button", { name: "Fill in from photo" }),
    );
    expect(
      await screen.findByText("Filled in from your photo"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Recipe title")).toHaveDisplayValue(
      "Leek soup",
    );

    await user.press(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByLabelText("Recipe title")).toHaveDisplayValue("");
    await user.press(
      screen.getByRole("button", { name: "Fill in from photo" }),
    );
    await screen.findByText("Filled in from your photo");

    await user.press(screen.getByRole("button", { name: "Create recipe" }));
    await waitFor(() =>
      expect(mocks.router.replace).toHaveBeenCalledWith("/recipe/new-recipe"),
    );
    const created = calls.find((call) => call.path === "/api/recipes")
      ?.body as Record<string, unknown>;
    expect(created.title).toBe("Leek soup");
    expect(created.image).toEqual({
      id: "img",
      src: "https://cdn.example/img.webp",
    });
  });

  it("explains a refused photo permission", async () => {
    const user = userEvent.setup();
    jest.mocked(pickRecipeImage).mockResolvedValue({
      status: "denied",
      message:
        "KitchenKin needs camera access to take a photo. Turn it on in Settings.",
    });
    const { client } = fakeApi({});
    await renderScreen(<RecipeFormScreen type="create" />, client);
    await user.press(screen.getByRole("button", { name: "Take photo" }));
    expect(await screen.findByText(/needs camera access/)).toBeOnTheScreen();
  });

  it("updates only the changed fields", async () => {
    const user = userEvent.setup();
    const { client, calls } = fakeApi({
      "PATCH /api/recipes/:id": () => ({ id: "cmxve36w900009kygmf1mqslg" }),
    });
    await renderScreen(
      <RecipeFormScreen type="update" initialRecipe={recipe()} />,
      client,
    );
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    const description = screen.getByLabelText("Description");
    await user.clear(description);
    await user.type(description, "Even fluffier.");
    await user.press(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mocks.router.back).toHaveBeenCalled());
    expect(calls.at(-1)).toEqual(
      expect.objectContaining({
        method: "PATCH",
        path: "/api/recipes/cmxve36w900009kygmf1mqslg",
        body: {
          description: "Even fluffier.",
          id: "cmxve36w900009kygmf1mqslg",
        },
      }),
    );
  });
});
