import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { isThemePreference, type ThemePreference } from "@sverg84/kkds-mobile";

const KEY = "kitchenkin-theme";

/**
 * The Light / Dark / System choice, kept on the device. `loaded` is false
 * until the stored value is read, so the app can hold its splash screen
 * instead of flashing the wrong theme.
 */
export function useThemePreference() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((stored) => {
        if (isThemePreference(stored)) setPreference(stored);
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  const update = (next: ThemePreference) => {
    setPreference(next);
    void AsyncStorage.setItem(KEY, next).catch(() => undefined);
  };

  return { preference, setPreference: update, loaded };
}
