import { useSyncExternalStore } from "react";

import { authClient } from "@/lib/auth/auth-client";

const subscribe = () => () => {};

/** False on the server and while hydrating, then true. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * The signed-in user, pending until hydration is over. The session can arrive
 * before a streamed part of the page hydrates, and rendering it right away
 * wouldn't match the server's HTML (React then keeps stale content).
 */
export function useSession() {
  const { data, isPending } = authClient.useSession();
  const hydrated = useHydrated();
  return hydrated ? { data, isPending } : { data: null, isPending: true };
}
