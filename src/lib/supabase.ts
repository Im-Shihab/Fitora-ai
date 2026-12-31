import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { firebaseAuth } from "@/lib/firebase";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
function initializeClient() {
  if (!url || !key || url.includes("your-project.supabase.co") || key === "your-publishable-key") return null;
  try {
    return createClient<Database>(url, key, {
      // Firebase is the identity provider. The publishable key is public; the
      // Firebase ID token carries the user's identity and trusted custom claims.
      accessToken: async () => await firebaseAuth?.currentUser?.getIdToken() ?? null,
    });
  } catch {
    return null;
  }
}
export const supabase = initializeClient();
export const productImageBucket = import.meta.env.VITE_SUPABASE_PRODUCT_IMAGE_BUCKET?.trim() || "product-images";

