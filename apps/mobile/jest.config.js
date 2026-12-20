/** Screen tests on React Native's renderer, with Expo's preset. */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/test/setup.tsx"],
  testMatch: ["<rootDir>/test/**/*.test.tsx"],
  // Untranspiled ESM from Expo, React Native and the KKDS packages.
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|expo-router|lucide-react-native|react-native-svg|@sverg84/.*|@better-auth/.*|better-auth))",
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};
