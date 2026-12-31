import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, EyeOff, MessageSquareQuote, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminReviews, deleteReview, setReviewApproved } from "@/features/cms/cms-data";
import {
  AdminBadge, AdminConfirmDialog, AdminEmpty, AdminHeading,
  AdminKpiCard, AdminSearchInput, AdminState, AdminStatusTabs,
} from "./admin-ui";

export function ReviewsAdminPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "approved" | "hidden">("all");
  const [search, setSearch] = useState("");
  const reviews = useQuery({ queryKey: ["admin", "reviews"], queryFn: ({ signal }) => adminReviews(signal) });
  const toggle = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) => setReviewApproved(id, approved),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "reviews"] }); void qc.invalidateQueries({ queryKey: ["catalog"] }); },
  });
  const del = useMutation({
    mutationFn: deleteReview,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "reviews"] }); void qc.invalidateQueries({ queryKey: ["catalog"] }); },
  });

  const all = reviews.data ?? [];
  const avg = all.length ? (all.reduce((s, r) => s + r.rating, 0) / all.length).toFixed(1) : "—";
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(r => {
      if (filter === "approved" && !r.is_approved) return false;
      if (filter === "hidden" && r.is_approved) return false;
      if (q && !`${r.products?.name ?? ""} ${r.body ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, filter, search]);

  return (
    <div className="admin-page">
      <AdminHeading title="Reviews" description="Moderate customer ratings and reviews across the catalog." />
      <div className="adm-kpi-grid-4">
        <AdminKpiCard label="Total reviews" value={all.length} icon={MessageSquareQuote} tone="brand" />
        <AdminKpiCard label="Average rating" value={avg === "—" ? "—" : `${avg} / 5`} icon={Star} tone="warn" />
        <AdminKpiCard label="Approved" value={all.filter(r => r.is_approved).length} icon={CheckCircle2} tone="good" />
        <AdminKpiCard label="Hidden" value={all.filter(r => !r.is_approved).length} icon={EyeOff} tone="danger" />
      </div>

      <div className="adm-filter-card">
        <AdminSearchInput value={search} onChange={setSearch} placeholder="Search product or review comment…" ariaLabel="Search reviews" />
      </div>

      <AdminStatusTabs
        active={filter}
        onChange={setFilter}
        ariaLabel="Filter reviews by moderation status"
        items={[
          { key: "all", label: "All", count: all.length },
          { key: "approved", label: "Approved", count: all.filter(r => r.is_approved).length },
          { key: "hidden", label: "Hidden", count: all.filter(r => !r.is_approved).length },
        ]}
      />

      <AdminState loading={reviews.isPending} error={reviews.error} retry={() => void reviews.refetch()}>
        {!rows.length ? <AdminEmpty>No reviews match this filter.</AdminEmpty> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Product</th><th>Rating</th><th>Comment</th><th>Verified</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.products?.name ?? "—"}</td>
                    <td><AdminBadge tone="warn">{r.rating} / 5 ★</AdminBadge></td>
                    <td style={{ whiteSpace: "normal", maxWidth: 340 }}>{r.body || "—"}</td>
                    <td><AdminBadge tone={r.verified_purchase ? "good" : "neutral"}>{r.verified_purchase ? "Verified" : "Unverified"}</AdminBadge></td>
                    <td><AdminBadge tone={r.is_approved ? "good" : "warn"}>{r.is_approved ? "Approved" : "Hidden"}</AdminBadge></td>
                    <td>
                      <div className="admin-actions">
                        <Button size="sm" variant="outline" onClick={() => toggle.mutate({ id: r.id, approved: !r.is_approved })}>{r.is_approved ? "Hide" : "Approve"}</Button>
                        <AdminConfirmDialog
                          title="Delete review?"
                          description="This permanently removes the customer review from the catalog."
                          confirmLabel="Delete"
                          disabled={del.isPending}
                          onConfirm={() => del.mutate(r.id)}
                          trigger={<Button size="sm" variant="ghost">Delete</Button>}
                        />
                      </div>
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
