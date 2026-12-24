import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Heading } from "@sverg84/kkds-mobile";

/** A tab screen's title (level 1) with an optional action on the right. */
export function ScreenTitle({
  children,
  action,
}: {
  children: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <Heading level={1} size="2xl" style={styles.title}>
        {children}
      </Heading>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  title: { flex: 1 },
});
