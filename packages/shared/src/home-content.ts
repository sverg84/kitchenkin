import type { AllergenLabel } from "./allergens";

/**
 * Fixed content on the home page, the same on web and mobile. None of it is
 * read from the database, so it shows even when there are no recipes.
 */

/** Searches offered under the search field. */
export const HOME_SUGGESTIONS = ["Pasta", "Chicken", "Soup", "Salad"] as const;

/** The dish beside the title: an example of what a recipe shows, not a link. */
export const HOME_EXAMPLE_RECIPE = {
  title: "Shrimp Pad Thai",
  prepMinutes: 25,
  cookMinutes: 10,
  allergens: ["Eggs", "Fish", "Peanuts", "Shellfish"],
  photoAlt:
    "A blue plate of shrimp pad thai with lime, bean sprouts and crushed peanuts, seen from above",
} as const satisfies {
  title: string;
  prepMinutes: number;
  cookMinutes: number;
  allergens: readonly AllergenLabel[];
  photoAlt: string;
};

/** What "Fill in from photo" would draft from the example photo. */
export const EXAMPLE_DRAFT = {
  photoAlt: "Shakshuka in a brown clay pot beside a loaf of bread",
  title: "Shakshuka",
  description:
    "Eggs gently poached in a spiced tomato and pepper sauce, cooked and served in the same skillet.",
  prepMinutes: "10",
  cookMinutes: "25",
  servings: "3",
  ingredients: [
    { amount: "6", name: "large eggs" },
    { amount: "800 g", name: "crushed tomatoes" },
    { amount: "1 cup", name: "red bell pepper, sliced" },
    { amount: "1 cup", name: "onion, sliced" },
    { amount: "1 tbsp", name: "garlic, minced" },
    { amount: "2 tsp", name: "smoked paprika" },
  ],
  note: "Plus 3 more ingredients and 4 steps. Amounts, times and steps are estimates, so check them before you save.",
} as const;

export type ExampleDraftPhase = "filled" | "reading" | "empty";

/** Announced only after someone uses the buttons, not when the page opens. */
export const EXAMPLE_DRAFT_ANNOUNCEMENTS: Record<ExampleDraftPhase, string> = {
  filled: "Example draft filled in",
  reading: "Reading your photo…",
  empty: "Example draft cleared",
};

/** Long enough to see the draft arrive; nothing is sent or read. */
export const EXAMPLE_DRAFT_READING_MS = 1200;

export const SOURCE_URL = "https://github.com/sverg84/kitchenkin";
/** Attribution for the Wikimedia Commons photos (CC BY / CC BY-SA). */
export const PHOTO_CREDITS_URL = `${SOURCE_URL}/blob/main/docs/demo-photo-credits.md`;
