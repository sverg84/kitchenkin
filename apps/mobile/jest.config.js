const preset = require("jest-expo/jest-preset");

/** Screen tests on React Native's renderer, with Expo's preset. */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/test/setup.tsx"],
  testMatch: ["<rootDir>/test/**/*.test.tsx"],
  // The first test in a file also compiles React Native when the cache is cold (CI).
  testTimeout: 20_000,
  // Better Auth ships ES modules only (.mjs), which the preset leaves alone.
  transform: {
    ...preset.transform,
    "\\.mjs$": preset.transform["\\.[jt]sx?$"],
  },
  // Untranspiled ESM from Expo, React Native and the KKDS packages.
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|expo-router|lucide-react-native|react-native-svg|@sverg84/.*|@better-auth/.*|better-auth|@better-fetch/.*|better-call|nanostores|jose|@noble/.*))",
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};
