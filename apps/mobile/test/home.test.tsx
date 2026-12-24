import { AccessibilityInfo, StyleSheet } from "react-native";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import {
  EXAMPLE_DRAFT_READING_MS,
  HOME_SUGGESTIONS,
  PHOTO_CREDITS_URL,
} from "@kk/shared";

import HomeScreen from "@/app/(tabs)/index";
import SignInScreen from "@/app/sign-in";
import { authClient } from "@/lib/auth/auth-client";
import { connection, fakeApi, recipe, renderScreen } from "./render";
import { mocks, signIn } from "./mocks";

// Provider sign-in opens a browser; here it just succeeds.
jest.mock("@/lib/auth/social-sign-in", () => ({
  useSocialSignIn: () => ({
    status: "idle",
    error: null,
    signIn: jest.fn(async () => undefined),
  }),
}));

const NEWEST_TITLE = "See what’s in it before you start";
const id = (n: number) => `cmxve36w900009kygmf1mqsl${n}`;

const renderHome = (recipes = [recipe()]) => {
  const api = fakeApi({ "GET /api/recipes": () => connection(recipes) });
  return renderScreen(<HomeScreen />, api.client).then(() => api);
};

describe("Home: search", () => {
  it("opens results on the Recipes tab from the keyboard and the button", async () => {
    const user = userEvent.setup();
    await renderHome();
    const field = screen.getByLabelText("Search recipes");
    await user.type(field, " pad thai ", { submitEditing: true });
    expect(mocks.router.navigate).toHaveBeenLastCalledWith({
      pathname: "/recipes",
      params: { search: "pad thai" },
    });
    expect(field).toHaveProp("value", "");

    await user.type(field, "curry");
    await user.press(screen.getByRole("button", { name: "Find recipes" }));
    expect(mocks.router.navigate).toHaveBeenLastCalledWith({
      pathname: "/recipes",
      params: { search: "curry" },
    });
  });

  it("opens each suggestion's results", async () => {
    const user = userEvent.setup();
    await renderHome();
    for (const term of HOME_SUGGESTIONS) {
      await user.press(
        screen.getByRole("button", { name: `Search for ${term}` }),
      );
      expect(mocks.router.navigate).toHaveBeenLastCalledWith({
        pathname: "/recipes",
        params: { search: term },
      });
    }
  });

  it("browses every recipe, clearing any earlier search", async () => {
    const user = userEvent.setup();
    await renderHome([]);
    await user.press(
      screen.getByRole("button", { name: "Browse all recipes" }),
    );
    expect(mocks.router.navigate).toHaveBeenLastCalledWith({
      pathname: "/recipes",
      params: { search: "" },
    });
  });
});

describe("Home: photo draft example", () => {
  const announced = () =>
    jest
      .mocked(AccessibilityInfo.announceForAccessibilityWithOptions)
      .mock.calls.map(([message]) => message);

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the draft as text, not fields, and announces nothing at first", async () => {
    await renderHome([]);
    expect(screen.getByLabelText("Recipe title: Shakshuka")).toBeOnTheScreen();
    expect(screen.getByLabelText("Servings: 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("6 large eggs")).toBeOnTheScreen();
    // The search field is the only input on the screen.
    expect(screen.queryByLabelText("Recipe title")).toBeNull();
    expect(announced()).toEqual([]);
  });

  it("clears, keeps the screen reader's place, and fills in again", async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await renderHome([]);

    await user.press(screen.getByRole("button", { name: "Undo" }));
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(screen.getByLabelText("Recipe title: Empty")).toBeOnTheScreen();
    expect(screen.getByLabelText("Ingredients: Empty")).toBeOnTheScreen();
    expect(screen.queryByLabelText("6 large eggs")).toBeNull();
    expect(announced()).toEqual(["Example draft cleared"]);
    const focus = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledWith(expect.anything(), "focus");

    await user.press(
      screen.getByRole("button", { name: "Fill in from photo" }),
    );
    expect(
      screen.getByRole("button", { name: "Reading your photo…" }),
    ).toBeBusy();
    expect(screen.getByLabelText("Recipe title: Empty")).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(EXAMPLE_DRAFT_READING_MS);
    });
    expect(screen.getByLabelText("Recipe title: Shakshuka")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Undo" })).toBeOnTheScreen();
    expect(announced()).toEqual([
      "Example draft cleared",
      "Reading your photo…",
      "Example draft filled in",
    ]);
  });
});

describe("Home: newest recipes", () => {
  it("shows the first three from the API, which open", async () => {
    const user = userEvent.setup();
    const { calls } = await renderHome(
      [1, 2, 3, 4].map((n) => recipe({ id: id(n), title: `Recipe ${n}` })),
    );
    expect(
      await screen.findByRole("heading", { name: NEWEST_TITLE }),
    ).toBeOnTheScreen();
    expect(
      screen.getAllByRole("heading", { name: /^Recipe \d$/ }),
    ).toHaveLength(3);
    expect(screen.queryByText("Recipe 4")).toBeNull();
    expect(calls.map((call) => call.path)).toEqual(["/api/recipes"]);
    await user.press(screen.getAllByRole("link", { name: /Recipe 2/ })[0]!);
    expect(mocks.router.push).toHaveBeenCalledWith(`/recipe/${id(2)}`);
  });

  it("is left out when there are no recipes", async () => {
    const { calls } = await renderHome([]);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(screen.queryByText(NEWEST_TITLE)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Share a recipe" }),
    ).toBeOnTheScreen();
  });

  it("is left out when the request fails", async () => {
    const { client, calls } = fakeApi({
      "GET /api/recipes": () => {
        throw new Error("Offline");
      },
    });
    await renderScreen(<HomeScreen />, client);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(screen.queryByText(NEWEST_TITLE)).toBeNull();
    expect(screen.queryByText("Offline")).toBeNull();
    expect(
      screen.getByRole("heading", { name: "What are you cooking tonight?" }),
    ).toBeOnTheScreen();
  });
});

describe("Home: share a recipe", () => {
  it("opens the new-recipe form when signed in", async () => {
    const user = userEvent.setup();
    signIn();
    await renderHome([]);
    expect(screen.queryByText("Sign in with Google or Reddit.")).toBeNull();
    await user.press(screen.getByRole("button", { name: "Share a recipe" }));
    expect(mocks.router.push).toHaveBeenCalledWith("/recipe/new");
  });

  it("goes through sign-in when signed out", async () => {
    const user = userEvent.setup();
    await renderHome([]);
    expect(
      screen.getByText("Sign in with Google or Reddit."),
    ).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Share a recipe" }));
    expect(mocks.router.push).toHaveBeenCalledWith({
      pathname: "/sign-in",
      params: { next: "/recipe/new" },
    });
  });

  it.each([
    [
      "/recipe/new",
      () => expect(mocks.router.replace).toHaveBeenCalledWith("/recipe/new"),
    ],
    // Anything else, such as a path from a link, just closes sign-in.
    ["/profile", () => expect(mocks.router.back).toHaveBeenCalledTimes(1)],
  ])("after sign-in with next=%s", async (next, check) => {
    const user = userEvent.setup();
    mocks.params.current = { next };
    jest
      .mocked(authClient.getSession)
      .mockResolvedValueOnce({ data: { user: { id: "u1" } } } as never);
    await renderScreen(<SignInScreen />, fakeApi({}).client);
    await user.press(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    await waitFor(check);
  });
});

describe("Home: structure", () => {
  it("has header roles on every heading and 44pt buttons", async () => {
    await renderHome([]);
    const headings = [
      "What are you cooking tonight?",
      "Add a photo and we’ll draft the recipe",
      "Example draft",
      "Ingredients",
      "What’s the dish everyone asks you for?",
    ];
    expect(screen.getAllByRole("heading")).toHaveLength(headings.length);
    for (const name of headings)
      expect(screen.getByRole("heading", { name })).toBeOnTheScreen();
    for (const button of [
      ...screen.getAllByRole("button"),
      ...screen.getAllByRole("link"),
    ]) {
      expect(
        StyleSheet.flatten(button.props.style).minHeight,
      ).toBeGreaterThanOrEqual(44);
    }
  });

  it("links to the photo credits", async () => {
    const user = userEvent.setup();
    await renderHome([]);
    await user.press(screen.getByRole("link", { name: "Photo credits" }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(PHOTO_CREDITS_URL);
  });
});
