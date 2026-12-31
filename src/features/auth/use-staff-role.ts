import { getIdTokenResult, type User } from "firebase/auth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./auth-context";

export type StaffRole =
  | "super_admin"
  | "admin"
  | "product_manager"
  | "inventory_manager"
  | "order_manager"
  | "customer_support";

const STAFF_ROLES = new Set<string>([
  "super_admin",
  "admin",
  "product_manager",
  "inventory_manager",
  "order_manager",
  "customer_support",
]);

export async function resolveStaffRole(user: User | null): Promise<StaffRole | null> {
  if (!user || !user.emailVerified) return null;
  const token = await getIdTokenResult(user);
  if (token.claims.superAdmin === true) return "super_admin";
  // Check the database-backed role before falling back to legacy admin/staff claims
  // so allowlisted super_admin accounts always receive full privileges.
  if (supabase) {
    const { data, error } = await supabase.rpc("fitora_my_staff_role");
    if (!error && typeof data === "string" && STAFF_ROLES.has(data)) {
      return data as StaffRole;
    }
  }
  if (token.claims.admin === true) return "admin";
  return token.claims.staff === true ? "admin" : null;
}

export function defaultAdminRouteForRole(role: StaffRole | null): string {
  switch (role) {
    case "product_manager":
    case "inventory_manager":
      return "/fitora/admin/products";
    case "customer_support":
      return "/fitora/admin/messages";
    case "super_admin":
    case "admin":
    case "order_manager":
    default:
      return "/fitora/admin";
  }
}

export function useStaffRole() {
  const { user, loading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ["auth", "staff-role", user?.uid ?? null, user?.emailVerified ?? false],
    queryFn: () => resolveStaffRole(user),
    enabled: !authLoading && !!user && user.emailVerified,
    staleTime: 60_000,
    retry: 0,
  });
  return {
    role: user && user.emailVerified ? (query.data ?? null) : null,
    loading: authLoading || (!!user && user.emailVerified && query.isPending),
    error: query.error,
  };
}
