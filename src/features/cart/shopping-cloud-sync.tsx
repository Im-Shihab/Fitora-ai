import { useEffect } from "react";
import { useAuth } from "@/features/auth/auth-context";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { supabase } from "@/lib/supabase";
import { useShopping } from "@/stores/shopping";
import { loadShoppingSnapshot, persistShoppingSnapshot } from "./shopping-sync";

/** Keeps authenticated customers' cart and wishlist synced with their Supabase profile. */
export function ShoppingCloudSync() {
  const { user, loading } = useAuth();
  useEffect(() => {
    let disposed = false;
    let readyUid: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let saving = Promise.resolve();
    const store = useShopping;
    const clear = () => store.setState({ ownerUid: null, cart: [], wishlist: [] });
    const stop = store.subscribe(state => {
      if (!readyUid || state.ownerUid !== readyUid) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const uid = readyUid;
        if (!uid || store.getState().ownerUid !== uid) return;
        const snapshot = store.getState();
        saving = saving.catch(() => undefined).then(async () => {
          if (disposed || store.getState().ownerUid !== uid) return;
          const profileId = await ensureProfile();
          if (!disposed && store.getState().ownerUid === uid) {
            await persistShoppingSnapshot(profileId, snapshot.cart, snapshot.wishlist);
          }
        });
        void saving.catch(error => console.error("Could not sync Fitora shopping data.", error));
      }, 350);
    });

    async function ensureProfile(): Promise<string> {
      if (!supabase) throw new Error("Shopping sync is not configured.");
      let lastError: Error | undefined;
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error } = await supabase.rpc("fitora_ensure_profile");
        if (!error && data) return data;
        lastError = new Error(error?.message || "Could not create the customer profile.");
        // Do not retry deterministic authorization/permission failures.
        if (error?.code === "42501" || error?.code === "PGRST301") break;
        await new Promise(resolve => setTimeout(resolve, 300 * (attempt + 1)));
      }
      throw lastError ?? new Error("Could not create the customer profile.");
    }

    async function hydrate() {
      if (loading) return;
      if (!user || !user.emailVerified || !supabase) {
        readyUid = null;
        // Clear only previously cloud-owned state on sign-out so guest browsing
        // keeps its local bag while signed-out users never see another account's items.
        if (store.getState().ownerUid !== null) clear();
        return;
      }
      const uid = user.uid;
      readyUid = null;
      // Capture guest items (ownerUid === null) OR this user's own cached items
      // BEFORE clearing, so signing in merges the guest bag instead of wiping it.
      const prior = store.getState();
      const canMergeLocal = prior.ownerUid === null || prior.ownerUid === uid;
      const localCart = canMergeLocal ? prior.cart : [];
      const localWishlist = canMergeLocal ? prior.wishlist : [];
      clear();
      try {
        if (await isDemoCatalog()) return;
        const profileId = await ensureProfile();
        const snapshot = await loadShoppingSnapshot(profileId, localCart, localWishlist);
        if (disposed || user.uid !== uid) return;
        store.setState({ ...snapshot, ownerUid: uid });
        readyUid = uid;
        await persistShoppingSnapshot(profileId, snapshot.cart, snapshot.wishlist);
      } catch (error) {
        if (!disposed) console.error("Could not load Fitora shopping data.", error);
      }
    }
    void hydrate();
    return () => {
      disposed = true;
      readyUid = null;
      if (timer) clearTimeout(timer);
      stop();
    };
  }, [user, loading]);
  return null;
}
