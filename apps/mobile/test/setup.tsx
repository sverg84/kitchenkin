import { AccessibilityInfo } from "react-native";

// Icons draw with react-native-svg's native views, which Jest doesn't have.
jest.mock("lucide-react-native", () => {
  const React = require("react");
  const { View } = require("react-native");
  return new Proxy(
    {},
    {
      get: (_target, name: string) =>
        name === "__esModule"
          ? true
          : (props: Record<string, unknown>) =>
              React.createElement(View, {
                testID: `icon-${name}`,
                "aria-hidden": props["aria-hidden"],
              }),
    },
  );
});

import { mocks } from "./mocks";

// Navigation: record pushes, and let tests set route params.
jest.mock("expo-router", () => {
  const { mocks } = require("./mocks");
  return {
    useRouter: () => mocks.router,
    useLocalSearchParams: () => mocks.params.current,
    Stack: { Screen: () => null },
    Link: ({ children }: { children: unknown }) => children,
  };
});

// The signed-in user, per test.
jest.mock("@/lib/auth/auth-client", () => {
  const { mocks } = require("./mocks");
  return {
    authClient: {
      useSession: () => ({ data: mocks.session.current, isPending: false }),
      getSession: jest.fn(async () => ({ data: mocks.session.current })),
      signIn: { social: jest.fn(), email: jest.fn() },
      signOut: jest.fn(),
    },
    getAuthCookie: () => "",
  };
});

jest.mock("expo-image", () => {
  const { View } = require("react-native");
  return { Image: View };
});

jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(async () => undefined),
}));

jest.mock("@/lib/image", () => ({
  pickRecipeImage: jest.fn(),
  nativeImageFormData: () => () => new FormData(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => undefined);
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions")
    .mockImplementation(() => undefined);
  jest
    .spyOn(AccessibilityInfo, "sendAccessibilityEvent")
    .mockImplementation(() => undefined);
  mocks.session.current = null;
  mocks.params.current = {};
});
