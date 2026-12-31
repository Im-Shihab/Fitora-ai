import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useStaffRole } from "@/features/auth/use-staff-role";
import { adminActivityLogs, logStaffAction } from "@/features/cms/cms-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";

const roles = ["customer", "product_manager", "inventory_manager", "order_manager", "customer_support"];
const labels: Record<string, string> = {
  customer: "Customer",
  product_manager: "Product manager",
  inventory_manager: "Inventory manager",
  order_manager: "Order manager",
  customer_support: "Customer support",
  admin: "Admin",
  super_admin: "Super admin",
};
type StaffRow = { user_id: string; firebase_uid: string; full_name: string | null; role: string };

export function StaffAdminPage() {
  const { role: currentRole, loading: roleLoading } = useStaffRole();
  const isSuperAdmin = currentRole === "super_admin";
  const [uid, setUid] = useState("");
  const [role, setRole] = useState("customer_support");
  const refresh = useAdminRefresh();
  const list = useQuery({
    queryKey: ["admin", "staff"],
    enabled: isSuperAdmin,
    queryFn: async () => {
      if (!supabase) throw new Error("Staff management is not configured.");
      const { data, error } = await supabase.rpc("fitora_list_staff_profiles");
      if (error) throw new Error(error.message);
      return (data ?? []) as StaffRow[];
    },
  });
  const logs = useQuery({
    queryKey: ["admin", "activity-logs"],
    enabled: isSuperAdmin,
    queryFn: ({ signal }) => adminActivityLogs(signal),
    retry: 0,
  });
  const assign = useMutation({
    mutationFn: async () => {
      if (!supabase) throw new Error("Staff management is not configured.");
      const { error } = await supabase.rpc("fitora_assign_staff_role", { p_firebase_uid: uid.trim(), p_role: role });
      if (error) throw new Error(error.message);
      void logStaffAction("staff_role_assigned", "staff_role", uid.trim(), { role });
    },
    onSuccess: () => { setUid(""); refresh(); },
  });
  if (roleLoading) return <div className="admin-page"><AdminHeading title="Staff access" description="Checking administrator access." /><AdminState loading /></div>;
  if (!isSuperAdmin) return <div className="admin-page"><AdminHeading title="Staff access" description="Staff permissions are managed by the four authorized Fitora super-admins." /><AdminEmpty>Only the four approved super-admin accounts can assign staff roles. Customers remain customers until explicitly assigned.</AdminEmpty></div>;
  return <div className="admin-page"><AdminHeading title="Staff access" description="Assign least-privilege team roles and audit staff activity." />
    <form className="admin-panel admin-form" onSubmit={event => { event.preventDefault(); assign.mutate(); }}>
      <h2>Assign role</h2><p className="admin-note">Use the account’s Firebase UID. The person must have signed in once. Protected super-admin accounts cannot be downgraded or deactivated.</p>
      <label>Firebase UID<Input required minLength={1} maxLength={128} value={uid} onChange={event => setUid(event.target.value)} autoComplete="off" /></label>
      <label>Role<select value={role} onChange={event => setRole(event.target.value)}>{roles.map(item => <option key={item} value={item}>{labels[item]}</option>)}</select></label>
      {assign.error && <p className="admin-error" role="alert">{assign.error.message}</p>}
      <Button type="submit" disabled={assign.isPending || !uid.trim()}>{assign.isPending ? "Saving…" : "Save access"}</Button>
    </form>
    <AdminState loading={list.isPending} error={list.error} retry={() => void list.refetch()}>
      {!list.data?.length ? <AdminEmpty>No customer profiles yet. Accounts appear after their first sign-in.</AdminEmpty> :
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Firebase UID</th><th>Role</th></tr></thead><tbody>
          {list.data.map(item => <tr key={item.user_id}><td>{item.full_name || "Unnamed customer"}</td><td><code>{item.firebase_uid}</code></td><td><span className="admin-badge">{labels[item.role] ?? item.role}</span></td></tr>)}
        </tbody></table></div>}
    </AdminState>
    <section className="admin-section">
      <h2>Staff activity log</h2>
      <AdminState loading={logs.isPending} error={logs.error}>
        {!logs.data?.length ? <AdminEmpty>No staff actions recorded yet.</AdminEmpty> : (
          <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>When</th><th>Role</th><th>Action</th><th>Entity</th></tr></thead>
            <tbody>{logs.data.map(entry => <tr key={entry.id}>
              <td>{new Date(entry.created_at).toLocaleString("en-BD")}</td>
              <td>{entry.actor_role ?? "—"}</td>
              <td><code>{entry.action}</code></td>
              <td>{entry.entity_type}{entry.entity_id ? ` · ${entry.entity_id.slice(0, 12)}` : ""}</td>
            </tr>)}</tbody>
          </table></div>
        )}
      </AdminState>
    </section>
  </div>;
}
