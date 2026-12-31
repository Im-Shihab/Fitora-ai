import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt } from "@/features/catalog/catalog-data";
import { adminCustomers, exportCsv, setCustomerAccountStatus } from "@/features/cms/cms-data";
import { useStaffRole } from "@/features/auth/use-staff-role";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";

export function CustomersAdminPage() {
  const { role } = useStaffRole();
  const isAdmin = role === "super_admin" || role === "admin";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const refresh = useAdminRefresh();
  const customers = useQuery({ queryKey: ["admin", "customers"], queryFn: adminCustomers });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (customers.data ?? []).filter(c => {
      if (statusFilter !== "all" && c.account_status !== statusFilter) return false;
      if (q && !`${c.full_name ?? ""} ${c.phone ?? ""} ${c.firebase_uid}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [customers.data, search, statusFilter]);

  const toggleStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "active" | "suspended" }) => setCustomerAccountStatus(id, status),
    onSuccess: refresh,
  });

  function downloadCsv() {
    exportCsv(
      `fitora-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Name", "Phone", "Firebase_UID", "Role", "Status", "Orders", "Total_Spent_BDT", "Joined"],
      filtered.map(c => [c.full_name ?? "", c.phone ?? "", c.firebase_uid, c.staff_role ?? "customer", c.account_status, c.order_count, c.total_spent_bdt, c.created_at]),
    );
  }

  return <div className="admin-page">
    <AdminHeading
      title="Customers"
      description="Customer directory, purchase totals, order counts, and account status."
      action={<Button variant="outline" onClick={downloadCsv} disabled={!filtered.length}><Download size={15} /> Export CSV</Button>}
    />
    <div className="admin-toolbar">
      <Input className="admin-search" type="search" placeholder="Search name, phone, or UID" value={search} onChange={e => setSearch(e.target.value)} />
      {(["all", "active", "suspended"] as const).map(item => (
        <button key={item} type="button" className="admin-tab" aria-pressed={statusFilter === item} onClick={() => setStatusFilter(item)}>{item}</button>
      ))}
    </div>
    {toggleStatus.error && <p className="admin-error" role="alert">{toggleStatus.error.message}</p>}
    <AdminState loading={customers.isPending} error={customers.error} retry={() => void customers.refetch()}>
      {!filtered.length ? <AdminEmpty>No customer accounts found.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Customer</th><th>Phone</th><th>Role</th><th>Orders</th><th>Total spent</th><th>Status</th><th>Joined</th><th></th></tr></thead>
          <tbody>{filtered.map(c => <tr key={c.id}>
            <td><strong>{c.full_name || "Unnamed customer"}</strong><br /><code className="text-xs">{c.firebase_uid.slice(0, 12)}…</code></td>
            <td>{c.phone || "—"}</td>
            <td><span className="admin-badge">{c.staff_role || "customer"}</span></td>
            <td>{c.order_count}</td>
            <td>{formatBdt(Number(c.total_spent_bdt ?? 0))}</td>
            <td><span className={`admin-badge ${c.account_status === "active" ? "admin-badge-good" : "admin-badge-danger"}`}>{c.account_status}</span></td>
            <td>{new Date(c.created_at).toLocaleDateString("en-BD")}</td>
            <td>{isAdmin && !c.staff_role && (
              <Button size="sm" variant="outline" disabled={toggleStatus.isPending}
                onClick={() => toggleStatus.mutate({ id: c.id, status: c.account_status === "active" ? "suspended" : "active" })}>
                {c.account_status === "active" ? "Suspend" : "Reactivate"}
              </Button>
            )}</td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </div>;
}
