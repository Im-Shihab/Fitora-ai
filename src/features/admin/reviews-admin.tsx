import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminReviews, deleteReview, setReviewApproved } from "@/features/cms/cms-data";
import { AdminEmpty, AdminHeading, AdminState } from "./admin-ui";

export function ReviewsAdminPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "approved" | "hidden">("all");
  const reviews = useQuery({ queryKey: ["admin", "reviews"], queryFn: ({ signal }) => adminReviews(signal) });
  const toggle = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) => setReviewApproved(id, approved),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "reviews"] }); void qc.invalidateQueries({ queryKey: ["catalog"] }); },
  });
  const del = useMutation({
    mutationFn: deleteReview,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "reviews"] }); void qc.invalidateQueries({ queryKey: ["catalog"] }); },
  });
  const rows = (reviews.data ?? []).filter(r => filter === "all" ? true : filter === "approved" ? r.is_approved : !r.is_approved);
  const avg = reviews.data?.length ? (reviews.data.reduce((s, r) => s + r.rating, 0) / reviews.data.length).toFixed(1) : "—";

  return <div className="admin-page">
    <AdminHeading title="Reviews" description="Moderate customer ratings and reviews across the catalog." />
    <div className="admin-kpi-grid">
      <div className="admin-kpi-card"><span>Total reviews</span><strong>{reviews.data?.length ?? 0}</strong></div>
      <div className="admin-kpi-card"><span>Average rating</span><strong><Star size={18} className="inline mr-1" />{avg}</strong></div>
      <div className="admin-kpi-card"><span>Approved</span><strong>{reviews.data?.filter(r => r.is_approved).length ?? 0}</strong></div>
      <div className="admin-kpi-card"><span>Hidden</span><strong>{reviews.data?.filter(r => !r.is_approved).length ?? 0}</strong></div>
    </div>
    <div className="admin-toolbar">
      {(["all", "approved", "hidden"] as const).map(key => (
        <button key={key} type="button" className="admin-tab" aria-pressed={filter === key} onClick={() => setFilter(key)}>{key}</button>
      ))}
    </div>
    <AdminState loading={reviews.isPending} error={reviews.error} retry={() => void reviews.refetch()}>
      {!rows.length ? <AdminEmpty>No reviews match this filter.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Product</th><th>Rating</th><th>Comment</th><th>Verified</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.id}>
            <td>{r.products?.name ?? "—"}</td>
            <td>{r.rating} / 5</td>
            <td style={{ whiteSpace: "normal", maxWidth: 320 }}>{r.body || "—"}</td>
            <td>{r.verified_purchase ? "Yes" : "No"}</td>
            <td><span className={`admin-badge ${r.is_approved ? "admin-badge-good" : "admin-badge-warn"}`}>{r.is_approved ? "Approved" : "Hidden"}</span></td>
            <td><div className="admin-actions">
              <Button size="sm" variant="outline" onClick={() => toggle.mutate({ id: r.id, approved: !r.is_approved })}>{r.is_approved ? "Hide" : "Approve"}</Button>
              <Button size="sm" variant="ghost" onClick={() => del.mutate(r.id)}>Delete</Button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </div>;
}
