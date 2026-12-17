"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  getInitials,
} from "@sverg84/kkds-react";
import { queryKeys, type RecipeConnection, webApiClient } from "@kk/shared";

import type { UserProfileTabType } from "@/lib/auth/types";

import ProfileFavorites from "./profile-favorites";
import ProfileRecipes from "./profile-recipes";

interface UserProfileProps {
  activeTab: UserProfileTabType;
  user: {
    id?: string | null;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

export function UserProfile({ activeTab, user }: Readonly<UserProfileProps>) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<UserProfileTabType>(activeTab);

  useEffect(() => {
    const handlePopState = () => {
      const url = new URL(window.location.href);
      const tabParam = url.searchParams.get("tab");
      setTab(tabParam === "favorites" ? "favorites" : "recipes");
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const prefetchTab = useCallback(
    (target: UserProfileTabType) => {
      const queryKey =
        target === "recipes"
          ? queryKeys.recipes.mine()
          : queryKeys.recipes.favorites();
      const path =
        target === "recipes" ? "/api/recipes/mine" : "/api/recipes/favorites";

      void queryClient.prefetchInfiniteQuery({
        queryKey,
        initialPageParam: null as string | null,
        queryFn: async ({ pageParam }) =>
          webApiClient.get<RecipeConnection>(path, {
            searchParams: {
              first: 24,
              after: pageParam ?? undefined,
            },
          }),
        getNextPageParam: (lastPage: RecipeConnection) =>
          lastPage.pageInfo.hasNextPage
            ? lastPage.pageInfo.endCursor
            : undefined,
      });
    },
    [queryClient],
  );

  const onValueChange = useCallback((value: UserProfileTabType) => {
    setTab(value);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", value);
    window.history.replaceState({}, "", url.toString());
  }, []);

  const initials = getInitials(user.name) || "U";

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center space-y-4 sm:flex-row sm:space-x-6 sm:space-y-0">
        <Avatar className="size-24">
          {/* The name is the adjacent h1, so the photo is decorative. */}
          <AvatarImage src={user.image ?? undefined} alt="" />
          <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
        </Avatar>
        <div className="space-y-2 text-center sm:text-left">
          <h1 className="text-3xl font-bold">{user.name ?? "Your profile"}</h1>
          <p className="text-muted-foreground">{user.email}</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={onValueChange} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger
            value="recipes"
            onMouseEnter={() => prefetchTab("recipes")}
            onFocus={() => prefetchTab("recipes")}
          >
            My Recipes
          </TabsTrigger>
          <TabsTrigger
            value="favorites"
            onMouseEnter={() => prefetchTab("favorites")}
            onFocus={() => prefetchTab("favorites")}
          >
            Favorites
          </TabsTrigger>
        </TabsList>
        <TabsContent value="recipes" className="pt-4">
          {tab === "recipes" && <ProfileRecipes />}
        </TabsContent>
        <TabsContent value="favorites" className="pt-4">
          {tab === "favorites" && <ProfileFavorites />}
        </TabsContent>
      </Tabs>
    </div>
  );
}
