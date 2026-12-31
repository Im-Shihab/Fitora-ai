import type { User } from "firebase/auth";
import { supabase } from "@/lib/supabase";

type ClaimResult = {
  role: "authenticated";
  staff: boolean;
  admin: boolean;
  superAdmin?: boolean;
  updated?: boolean;
};

/**
 * Ask the trusted Supabase Edge Function (`fitora-sync-claims`) to verify the
 * Firebase ID token server-side and set the required Supabase `role: "authenticated"`
 * claim (plus Super Admin claims for the four allowlisted accounts only).
 * Never sends UID, email, or role in the request body.
 */
export async function syncFitoraClaims(user: User): Promise<ClaimResult> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const idToken = await user.getIdToken();
  const { data, error } = await supabase.functions.invoke<ClaimResult>("fitora-sync-claims", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
    body: {},
  });
  if (error || !data || data.role !== "authenticated") {
    throw new Error(error?.message || "Your account permissions could not be synchronized.");
  }

  // Only force a token refresh when claims were actually updated or the active
  // token does not yet carry the required Supabase `role: "authenticated"` claim.
  const currentToken = await user.getIdTokenResult();
  if (data.updated === true || currentToken.claims.role !== "authenticated") {
    await user.getIdToken(true);
  }

  const { error: profileError } = await supabase.rpc("fitora_ensure_profile");
  if (profileError) {
    throw new Error("Your Fitora profile could not be initialized.");
  }
  return data;
}
