import { screen, userEvent } from "@testing-library/react-native";

import { FavoriteToggle } from "@/components/favorite-toggle";
import { fakeApi, renderScreen } from "./render";
import { mocks, signIn } from "./mocks";

describe("FavoriteToggle", () => {
  it("sends signed-out users to sign in", async () => {
    const user = userEvent.setup();
    const { client } = fakeApi({});
    await renderScreen(
      <FavoriteToggle recipeId="r1" recipeTitle="Pancakes" favorited={false} />,
      client,
    );
    await user.press(
      screen.getByRole("button", {
        name: "Sign in to save Pancakes to favorites",
      }),
    );
    expect(mocks.router.push).toHaveBeenCalledWith("/sign-in");
  });

  it("saves a favorite for a signed-in user", async () => {
    const user = userEvent.setup();
    signIn();
    const { client, calls } = fakeApi({
      "POST /api/recipes/:id/favorite": () => ({ favorited: true }),
    });
    await renderScreen(
      <FavoriteToggle recipeId="r1" recipeTitle="Pancakes" favorited={false} />,
      client,
    );
    await user.press(
      screen.getByRole("switch", { name: "Save Pancakes to favorites" }),
    );
    expect(calls).toEqual([
      expect.objectContaining({
        method: "POST",
        path: "/api/recipes/r1/favorite",
        body: { favorited: true },
      }),
    ]);
  });
});
