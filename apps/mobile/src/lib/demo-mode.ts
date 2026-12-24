/**
 * Read-only demo builds (pointed at demo.kitchenkin.app) hide sign-in and
 * editing, like the web demo. Set EXPO_PUBLIC_KITCHENKIN_DEMO_MODE=true.
 */
export const DEMO_MODE =
  process.env.EXPO_PUBLIC_KITCHENKIN_DEMO_MODE === "true";
