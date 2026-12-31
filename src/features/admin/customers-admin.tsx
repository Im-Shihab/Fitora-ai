import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Download, TrendingUp, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBdt } from "@/features/catalog/catalog-data";
import { adminCustomers, exportCsv, setCustomerAccountStatus } from "@/features/cms/cms-data";
import { useStaffRole } from "@/features/auth/use-staff-role";
import {
  AdminBadge, AdminConfirmDialog, AdminEmpty, AdminHeading, AdminKpiCard,
  AdminSearchInput, AdminState, AdminStatusTabs, statusTone, useAdminRefresh,
} from "./admin-ui";

export function CustomersAdminPage() {
  const { role } = useStaffRole();
  const isAdmin = role === "super_admin" || role === "admin";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const refresh = useAdminRefresh();
  const customers = useQuery({ queryKey: ["admin", "customers"], queryFn: adminCustomers });

  const all = customers.data ?? [];
  const totalSpend = useMemo(() => all.reduce((sum, c) => sum + Number(c.total_spent_bdt ?? 0), 0), [all]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(c => {
      if (statusFilter !== "all" && c.account_status !== statusFilter) return false;
      if (q && !`${c.full_name ?? ""} ${c.phone ?? ""} ${c.firebase_uid}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, search, statusFilter]);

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

  return (
    <div className="admin-page">
      <AdminHeading
        title="Customers"
        description="Customer directory, purchase totals, order counts, and account status."
        action={<Button variant="outline" onClick={downloadCsv} disabled={!filtered.length}><Download size={15} /> Export CSV</Button>}
      />

      <div className="adm-kpi-grid-3">
        <AdminKpiCard label="Total customers" value={all.length} icon={Users} tone="brand" />
        <AdminKpiCard label="Active accounts" value={all.filter(c => c.account_status === "active").length} icon={UserCheck} tone="good" />
        <AdminKpiCard label="Total lifetime spend" value={formatBdt(totalSpend)} icon={TrendingUp} tone="info" />
      </div>

      <div className="adm-filter-card">
        <AdminSearchInput value={search} onChange={setSearch} placeholder="Search name, phone, or UID…" ariaLabel="Search customers" />
      </div>

      <AdminStatusTabs
        active={statusFilter}
        onChange={setStatusFilter}
        ariaLabel="Filter customers by account status"
        items={[
          { key: "all", label: "All", count: all.length },
          { key: "active", label: "Active", count: all.filter(c => c.account_status === "active").length },
          { key: "suspended", label: "Suspended", count: all.filter(c => c.account_status === "suspended").length },
        ]}
      />

      {toggleStatus.error && <p className="admin-error" role="alert">{toggleStatus.error.message}</p>}
      <AdminState loading={customers.isPending} error={customers.error} retry={() => void customers.refetch()}>
        {!filtered.length ? <AdminEmpty>No customer accounts found.</AdminEmpty> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Customer</th><th>Phone</th><th>Role</th><th>Orders</th><th>Total spent</th><th>Status</th><th>Joined</th><th></th></tr></thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id}>
                    <td>
                      <div className="adm-cell-meta">
                        <strong>{c.full_name || "Unnamed customer"}</strong>
                        <small><code>{c.firebase_uid.slice(0, 12)}…</code></small>
                      </div>
                    </td>
                    <td>{c.phone || "—"}</td>
                    <td><AdminBadge tone={statusTone(c.staff_role || "customer")}>{(c.staff_role || "customer").replaceAll("_", " ")}</AdminBadge></td>
                    <td className="tabular">{c.order_count}</td>
                    <td className="tabular font-semibold">{formatBdt(Number(c.total_spent_bdt ?? 0))}</td>
                    <td><AdminBadge tone={c.account_status === "active" ? "good" : "danger"}>{c.account_status}</AdminBadge></td>
                    <td className="tabular">{new Date(c.created_at).toLocaleDateString("en-BD")}</td>
                    <td>
                      {isAdmin && !c.staff_role && (
                        c.account_status === "active" ? (
                          <AdminConfirmDialog
                            title="Suspend customer account?"
                            description={`Suspend "${c.full_name || "Unnamed customer"}"? You can reactivate this account later.`}
                            confirmLabel="Suspend"
                            disabled={toggleStatus.isPending}
                            onConfirm={() => toggleStatus.mutate({ id: c.id, status: "suspended" })}
                            trigger={<Button size="sm" variant="outline">Suspend</Button>}
                          />
                        ) : (
                          <Button size="sm" variant="outline" disabled={toggleStatus.isPending} onClick={() => toggleStatus.mutate({ id: c.id, status: "active" })}>
                            Reactivate
                          </Button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminState>
    </div>
  );
}
