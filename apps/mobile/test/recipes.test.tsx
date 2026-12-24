import { act, screen, userEvent } from "@testing-library/react-native";

import RecipesScreen from "@/app/(tabs)/recipes";
import RecipeScreen from "@/app/recipe/[id]/index";
import { connection, fakeApi, recipe, renderScreen } from "./render";
import { mocks, signIn } from "./mocks";

describe("Recipes tab", () => {
  it("lists recipes and opens one", async () => {
    const user = userEvent.setup();
    const { client } = fakeApi({
      "GET /api/recipes": () => connection([recipe()]),
    });
    await renderScreen(<RecipesScreen />, client);
    expect(
      await screen.findByRole("heading", { name: "Pancakes" }),
    ).toBeOnTheScreen();
    await user.press(screen.getByRole("link"));
    expect(mocks.router.push).toHaveBeenCalledWith(
      "/recipe/cmxve36w900009kygmf1mqslg",
    );
  });

  it("searches after typing stops", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const { client, calls } = fakeApi({
      "GET /api/recipes": (_path, options) =>
        options?.searchParams?.search === "curry"
          ? connection([])
          : connection([recipe()]),
    });
    await renderScreen(<RecipesScreen />, client);
    await user.type(screen.getByLabelText("Search recipes"), "curry");
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(
      await screen.findByText('No recipes match "curry"'),
    ).toBeOnTheScreen();
    expect(calls.at(-1)?.searchParams?.search).toBe("curry");
    jest.useRealTimers();
  });

  it("opens with the search Home sends, then uses it up", async () => {
    mocks.params.current = { search: "soup" };
    const { client, calls } = fakeApi({
      "GET /api/recipes": () => connection([recipe()]),
    });
    await renderScreen(<RecipesScreen />, client);
    expect(screen.getByLabelText("Search recipes")).toHaveProp("value", "soup");
    expect(calls.map((call) => call.searchParams?.search)).toEqual(["soup"]);
    expect(mocks.router.setParams).toHaveBeenCalledWith({ search: undefined });
  });

  it("offers New recipe only when signed in", async () => {
    const { client } = fakeApi({ "GET /api/recipes": () => connection([]) });
    const signedOut = await renderScreen(<RecipesScreen />, client);
    expect(screen.queryByRole("button", { name: "New recipe" })).toBeNull();
    await signedOut.unmount();
    signIn();
    await renderScreen(<RecipesScreen />, client);
    expect(
      screen.getByRole("button", { name: "New recipe" }),
    ).toBeOnTheScreen();
  });

  it("explains a failed load and retries", async () => {
    const user = userEvent.setup();
    let fail = true;
    const { client } = fakeApi({
      "GET /api/recipes": () => {
        if (fail) throw new Error("Offline");
        return connection([recipe()]);
      },
    });
    await renderScreen(<RecipesScreen />, client);
    expect(await screen.findByText("Couldn't load recipes")).toBeOnTheScreen();
    fail = false;
    await user.press(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Pancakes" }),
    ).toBeOnTheScreen();
  });
});

describe("Recipe detail", () => {
  it("scales ingredients with the servings stepper", async () => {
    const user = userEvent.setup();
    mocks.params.current = { id: "cmxve36w900009kygmf1mqslg" };
    const { client } = fakeApi({ "GET /api/recipes/:id": () => recipe() });
    await renderScreen(<RecipeScreen />, client);
    expect(
      await screen.findByRole("checkbox", { name: "2 cup flour" }),
    ).toBeOnTheScreen();
    for (let i = 0; i < 4; i++) {
      await user.press(
        screen.getByRole("button", { name: "Increase servings" }),
      );
    }
    expect(
      screen.getByRole("checkbox", { name: "4 cup flour" }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Step 2: Cook.")).toBeOnTheScreen();
    expect(
      screen.getByRole("list", { name: "Contains: Eggs, Dairy" }),
    ).toBeOnTheScreen();
  });

  it("lets the author edit and delete", async () => {
    const user = userEvent.setup();
    signIn("u1");
    mocks.params.current = { id: "cmxve36w900009kygmf1mqslg" };
    const { client, calls } = fakeApi({
      "GET /api/recipes/:id": () => recipe(),
      "DELETE /api/recipes/:id": () => ({ success: true }),
    });
    await renderScreen(<RecipeScreen />, client);
    await user.press(await screen.findByRole("button", { name: "Edit" }));
    expect(mocks.router.push).toHaveBeenCalledWith(
      "/recipe/cmxve36w900009kygmf1mqslg/edit",
    );
    await user.press(screen.getByRole("button", { name: "Delete" }));
    await user.press(screen.getByRole("button", { name: "Delete recipe" }));
    expect(
      calls.some(
        (call) =>
          call.method === "DELETE" &&
          call.path === "/api/recipes/cmxve36w900009kygmf1mqslg",
      ),
    ).toBe(true);
    expect(mocks.router.back).toHaveBeenCalled();
  });

  it("hides author actions from other users", async () => {
    signIn("someone-else");
    mocks.params.current = { id: "cmxve36w900009kygmf1mqslg" };
    const { client } = fakeApi({ "GET /api/recipes/:id": () => recipe() });
    await renderScreen(<RecipeScreen />, client);
    expect(
      await screen.findByRole("heading", { name: "Pancakes" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });
});
