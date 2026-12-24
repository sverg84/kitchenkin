import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as WebBrowser from "expo-web-browser";
import { Info } from "lucide-react-native";
import { Alert, Button } from "@sverg84/kkds-mobile";
import { DEMO_READ_ONLY_MESSAGE, PHOTO_CREDITS_URL } from "@kk/shared";

import { Hero } from "@/components/home/hero";
import { NewestRecipes } from "@/components/home/newest-recipes";
import { PhotoDraftExample } from "@/components/home/photo-draft-example";
import { ShareRecipe } from "@/components/home/share-recipe";
import { DEMO_MODE } from "@/lib/demo-mode";

/** The start screen: what KitchenKin does, like the web home page. */
export default function HomeScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {DEMO_MODE ? (
          <View style={styles.demo}>
            <Alert
              icon={Info}
              title="Demo"
              description={DEMO_READ_ONLY_MESSAGE}
            />
          </View>
        ) : null}
        <Hero />
        <PhotoDraftExample />
        <NewestRecipes />
        {/* Nobody can sign in to the demo, so nobody could share one. */}
        {DEMO_MODE ? null : <ShareRecipe />}
        <Button
          variant="link"
          role="link"
          style={styles.credits}
          onPress={() => void WebBrowser.openBrowserAsync(PHOTO_CREDITS_URL)}
        >
          Photo credits
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  demo: { paddingHorizontal: 16, paddingTop: 16 },
  credits: { alignSelf: "center", marginVertical: 12 },
});
