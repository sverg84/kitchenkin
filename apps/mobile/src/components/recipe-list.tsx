import type { ReactElement } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { CookingPot, TriangleAlert } from "lucide-react-native";
import {
  Button,
  Empty,
  LoadMore,
  RecipeCard,
  RecipeCardSkeleton,
  useKkdsTheme,
  type IconComponent,
} from "@sverg84/kkds-mobile";
import { flattenRecipePages } from "@kk/client";
import { ApiRequestError, formatRecipeTagLabel, type RecipeConnection } from "@kk/shared";

import { renderExpoImage } from "@/components/expo-image";
import { FavoriteToggle } from "@/components/favorite-toggle";
import { resolveImageUrl } from "@/lib/api";

interface RecipeListProps {
  query: UseInfiniteQueryResult<InfiniteData<RecipeConnection>>;
  emptyTitle: string;
  emptyDescription?: string;
  emptyIcon?: IconComponent;
  emptyAction?: ReactElement;
  /** Scrolls with the list, above the first card (search bar, title). */
  header?: ReactElement;
  /** Hide the favorite hearts (e.g. on the user's own recipes). */
  showFavorites?: boolean;
}

/**
 * A paginated column of recipe cards: skeletons while loading, an error
 * with Retry, an empty state, pull to refresh, and more pages on scroll or
 * through the Load more button.
 */
export function RecipeList({
  query,
  emptyTitle,
  emptyDescription,
  emptyIcon = CookingPot,
  emptyAction,
  header,
  showFavorites = true,
}: RecipeListProps) {
  const router = useRouter();
  const theme = useKkdsTheme();
  const recipes = flattenRecipePages(query.data);
  const loadMore = () => {
    if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  };

  let body: ReactElement | null = null;
  if (query.isPending) {
    body = (
      <View style={styles.cards} aria-busy accessibilityLabel="Loading recipes">
        <RecipeCardSkeleton />
        <RecipeCardSkeleton />
      </View>
    );
  } else if (query.isError) {
    body = (
      <Empty icon={TriangleAlert} title="Couldn't load recipes" description={errorDescription(query.error)}>
        <Button variant="outline" onPress={() => void query.refetch()}>
          Try again
        </Button>
      </Empty>
    );
  } else if (recipes.length === 0) {
    body = (
      <Empty icon={emptyIcon} title={emptyTitle} description={emptyDescription}>
        {emptyAction}
      </Empty>
    );
  }

  return (
    <FlatList
      data={body ? [] : recipes}
      keyExtractor={(recipe) => recipe.id}
      contentContainerStyle={styles.content}
      ItemSeparatorComponent={() => <View style={styles.gap} />}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          {body}
        </View>
      }
      renderItem={({ item }) => (
        <RecipeCard
          title={item.title}
          description={item.description}
          imageUrl={resolveImageUrl(item.image?.src)}
          tags={item.tags.map(formatRecipeTagLabel)}
          allergens={item.allergens}
          prepMinutes={item.prepMinutes}
          cookMinutes={item.cookMinutes}
          headingLevel={2}
          onPress={() => router.push(`/recipe/${item.id}`)}
          renderImage={renderExpoImage}
          action={
            showFavorites ? (
              <FavoriteToggle recipeId={item.id} recipeTitle={item.title} favorited={item.isFavorited} />
            ) : undefined
          }
        />
      )}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        recipes.length > 0 ? (
          <LoadMore
            hasMore={Boolean(query.hasNextPage)}
            loading={query.isFetchingNextPage}
            onLoadMore={loadMore}
            endMessage={(query.data?.pages.length ?? 0) > 1 ? "You've seen every recipe" : undefined}
          />
        ) : undefined
      }
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          tintColor={theme.colors.primaryText}
        />
      }
      keyboardDismissMode="on-drag"
    />
  );
}

/** The server's message, or a plain one when the request never got an answer. */
export function errorDescription(error: Error): string {
  return error instanceof ApiRequestError ? error.message : "Check your connection and try again.";
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  header: { gap: 16, marginBottom: 16 },
  cards: { gap: 16 },
  gap: { height: 16 },
});
