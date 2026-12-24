import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { Sparkles } from "lucide-react-native";
import {
  Button,
  Card,
  Heading,
  Skeleton,
  Text,
  useKkdsTheme,
  type TextProps,
} from "@sverg84/kkds-mobile";
import {
  EXAMPLE_DRAFT,
  EXAMPLE_DRAFT_ANNOUNCEMENTS,
  EXAMPLE_DRAFT_READING_MS,
  type ExampleDraftPhase,
} from "@kk/shared";

import { HomeSection, SectionTitle } from "@/components/home/home-section";

/** From this text size on, short fields and amounts no longer fit side by side. */
const STACK_SCALE = 1.4;

/** Queued, so it follows what the screen reader is already saying about a button. */
function announcePhase(phase: ExampleDraftPhase) {
  AccessibilityInfo.announceForAccessibilityWithOptions(
    EXAMPLE_DRAFT_ANNOUNCEMENTS[phase],
    { queue: true },
  );
}

type FocusTarget = Parameters<
  typeof AccessibilityInfo.sendAccessibilityEvent
>[0];

/** Moves the screen reader to `button`. */
function focusOn(button: ComponentRef<typeof Button> | null) {
  // KKDS's types carry their own copy of React Native's element type.
  if (button)
    AccessibilityInfo.sendAccessibilityEvent(
      button as unknown as FocusTarget,
      "focus",
    );
}

/** The example's text, or a bar of the same size while there is no draft. */
function DraftText({
  phase,
  children,
  ...props
}: TextProps & { phase: ExampleDraftPhase; children: string }) {
  const theme = useKkdsTheme();
  if (phase === "filled") return <Text {...props}>{children}</Text>;
  return (
    <View style={styles.ghost}>
      <Text {...props} style={styles.invisible}>
        {children}
      </Text>
      {phase === "reading" ? (
        <Skeleton height={null} style={StyleSheet.absoluteFill} />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: theme.colors.muted,
              borderRadius: theme.tokens.radius.md,
            },
          ]}
        />
      )}
    </View>
  );
}

interface DraftFieldProps {
  label: string;
  phase: ExampleDraftPhase;
  /** Share the row with the fields beside it. */
  inRow?: boolean;
  children: string;
}

/** One field of the draft, read as one item: "Servings: 3". */
function DraftField({ label, phase, inRow, children }: DraftFieldProps) {
  const theme = useKkdsTheme();
  return (
    <View
      accessible
      aria-label={`${label}: ${phase === "filled" ? children : "Empty"}`}
      style={[styles.field, inRow && styles.fieldInRow]}
    >
      <Text weight="medium">{label}</Text>
      <View
        style={[
          styles.value,
          {
            borderColor: theme.colors.input,
            borderRadius: theme.tokens.radius.md,
          },
        ]}
      >
        <DraftText phase={phase}>{children}</DraftText>
      </View>
    </View>
  );
}

function DraftIngredients({ phase }: { phase: ExampleDraftPhase }) {
  const theme = useKkdsTheme();
  const { fontScale } = useWindowDimensions();
  const empty = phase !== "filled";
  const inRow = fontScale < STACK_SCALE;
  return (
    <View>
      <Heading level={4} size="base" weight="medium">
        Ingredients
      </Heading>
      {/* Without a draft the whole list is one item, "Ingredients: Empty". */}
      <View
        accessible={empty}
        aria-label={empty ? "Ingredients: Empty" : undefined}
      >
        {EXAMPLE_DRAFT.ingredients.map(({ amount, name }) => (
          <View
            key={name}
            accessible={!empty}
            aria-label={empty ? undefined : `${amount} ${name}`}
            style={[
              styles.ingredient,
              inRow && styles.ingredientInRow,
              { borderColor: theme.colors.border },
            ]}
          >
            <View style={inRow && { width: 64 * fontScale }}>
              <DraftText phase={phase} weight="semibold">
                {amount}
              </DraftText>
            </View>
            <View style={inRow && styles.ingredientName}>
              <DraftText phase={phase}>{name}</DraftText>
            </View>
          </View>
        ))}
      </View>
      <Text
        aria-hidden={empty}
        tone="muted"
        style={[styles.note, empty && styles.invisible]}
      >
        {EXAMPLE_DRAFT.note}
      </Text>
    </View>
  );
}

/**
 * Shows what "Fill in from photo" does on the recipe form, with a fixed
 * recipe. The draft is text rather than inputs, so nobody moves through
 * fields that lead nowhere.
 */
export function PhotoDraftExample() {
  const theme = useKkdsTheme();
  const { fontScale } = useWindowDimensions();
  const [phase, setPhase] = useState<ExampleDraftPhase>("filled");
  const fillRef = useRef<ComponentRef<typeof Button>>(null);
  const reading = phase === "reading";
  const inRow = fontScale < STACK_SCALE;

  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => {
      setPhase("filled");
      announcePhase("filled");
    }, EXAMPLE_DRAFT_READING_MS);
    return () => clearTimeout(timer);
  }, [reading]);

  return (
    <HomeSection background="muted">
      <SectionTitle>Add a photo and we’ll draft the recipe</SectionTitle>
      <Text size="lg" tone="muted">
        Take a picture of the finished dish. KitchenKin fills in the title,
        ingredients, steps and times, and you fix whatever it got wrong before
        you share it.
      </Text>
      <Image
        source={require("../../../assets/images/home/shakshuka.jpg")}
        style={[styles.photo, { borderRadius: theme.tokens.radius.lg }]}
        contentFit="cover"
        accessible
        accessibilityLabel={EXAMPLE_DRAFT.photoAlt}
      />
      <View style={styles.actions}>
        <View
          style={[
            styles.fillBackground,
            {
              backgroundColor: theme.colors.background,
              borderRadius: theme.tokens.radius.md,
            },
          ]}
        >
          <Button
            ref={fillRef}
            variant="outline"
            size="lg"
            icon={Sparkles}
            loading={reading}
            style={styles.fill}
            onPress={() => {
              setPhase("reading");
              announcePhase("reading");
            }}
          >
            {/* Its own Text, so that large text wraps beside the icon. */}
            <Text weight="medium" style={styles.fillLabel}>
              {reading
                ? EXAMPLE_DRAFT_ANNOUNCEMENTS.reading
                : "Fill in from photo"}
            </Text>
          </Button>
        </View>
        {phase === "filled" ? (
          <Button
            variant="link"
            onPress={() => {
              // This button is about to go away; don't drop the screen reader's place.
              focusOn(fillRef.current);
              setPhase("empty");
              announcePhase("empty");
            }}
          >
            Undo
          </Button>
        ) : null}
      </View>
      <Card style={styles.draft}>
        <Heading level={3} size="lg">
          Example draft
        </Heading>
        <DraftField label="Recipe title" phase={phase}>
          {EXAMPLE_DRAFT.title}
        </DraftField>
        <DraftField label="Description" phase={phase}>
          {EXAMPLE_DRAFT.description}
        </DraftField>
        <View style={inRow ? styles.row : styles.stack}>
          <DraftField label="Prep (min)" phase={phase} inRow={inRow}>
            {EXAMPLE_DRAFT.prepMinutes}
          </DraftField>
          <DraftField label="Cook (min)" phase={phase} inRow={inRow}>
            {EXAMPLE_DRAFT.cookMinutes}
          </DraftField>
          <DraftField label="Servings" phase={phase} inRow={inRow}>
            {EXAMPLE_DRAFT.servings}
          </DraftField>
        </View>
        <DraftIngredients phase={phase} />
      </Card>
    </HomeSection>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 16 / 9 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  fillBackground: { maxWidth: "100%" },
  fill: { paddingHorizontal: 20 },
  fillLabel: { flexShrink: 1 },
  draft: { gap: 20 },
  row: { flexDirection: "row", gap: 12 },
  stack: { gap: 20 },
  field: { gap: 8 },
  fieldInRow: { flex: 1 },
  value: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  ghost: { alignSelf: "flex-start" },
  invisible: { opacity: 0 },
  ingredient: { borderBottomWidth: 1, paddingVertical: 8 },
  ingredientInRow: { flexDirection: "row", gap: 12 },
  ingredientName: { flex: 1 },
  note: { marginTop: 12 },
});
