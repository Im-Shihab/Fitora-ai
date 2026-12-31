import { getFunctions, httpsCallable } from "firebase/functions";
import { firebaseApp } from "@/lib/firebase";
import type { User } from "firebase/auth";
import { supabase } from "@/lib/supabase";

type ClaimResult = { role: "authenticated"; staff: boolean; admin: boolean };

/** Ask the trusted Firebase function to set Supabase and Fitora role claims. */
export async function syncFitoraClaims(user: User): Promise<ClaimResult> {
  if (!firebaseApp) throw new Error("Firebase is not configured.");
  const sync = httpsCallable<Record<string, never>, ClaimResult>(
    getFunctions(firebaseApp, import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION?.trim() || "us-central1"),
    "syncFitoraClaims",
  );
  const result = await sync({});
  await user.getIdToken(true);
  if (supabase) {
    const { error } = await supabase.rpc("fitora_ensure_profile");
    if (error) throw new Error("Your Fitora profile could not be initialized.");
  }
  return result.data;
}
