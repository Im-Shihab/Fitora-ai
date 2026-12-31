import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, X, type LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import "./admin.css";

export type BadgeTone = "neutral" | "good" | "warn" | "info" | "danger" | "brand";

export function statusTone(status: string): BadgeTone {
  const s = status.toLowerCase();
  if (["paid", "delivered", "active", "confirmed", "approved", "published", "super_admin", "visible", "in_stock"].includes(s)) return "good";
  if (["pending", "unconfirmed", "low", "low_stock", "draft", "processing", "on_hold", "hidden", "inactive", "coming_soon"].includes(s)) return "warn";
  if (["shipped", "in_transit", "order_manager", "product_manager", "inventory_manager", "customer_support", "admin"].includes(s)) return "info";
  if (["cancelled", "failed", "refunded", "rejected", "out_of_stock", "archived", "disabled", "suspended", "expired"].includes(s)) return "danger";
  return "neutral";
}

export function AdminBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  const cls = tone === "neutral" ? "admin-badge" : `admin-badge admin-badge-${tone}`;
  return <span className={cls}>{children}</span>;
}

export const StatusBadge = AdminBadge;

export function AdminHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="admin-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export const AdminPageHeader = AdminHeading;

export function AdminKpiCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "brand",
  to,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: "brand" | "good" | "warn" | "info" | "danger";
  to?: string;
}) {
  const inner = (
    <>
      <div className="adm-kpi-body">
        <span className="adm-kpi-label">{label}</span>
        <strong className="adm-kpi-value">{value}</strong>
        {sublabel && <small className="adm-kpi-sub">{sublabel}</small>}
      </div>
      <span className={`adm-kpi-icon adm-kpi-icon-${tone}`} aria-hidden="true">
        <Icon size={18} strokeWidth={1.85} />
      </span>
    </>
  );
  if (to) return <Link to={to} className="adm-kpi-card">{inner}</Link>;
  return <div className="adm-kpi-card is-static">{inner}</div>;
}

export const StatCard = AdminKpiCard;

export function AdminSearchInput({
  value,
  onChange,
  placeholder = "Search…",
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  return (
    <div className="adm-filter-search">
      <Search size={15} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
      />
      {value && (
        <button type="button" className="adm-clear-btn" aria-label="Clear search" onClick={() => onChange("")}>
          <X size={13} />
        </button>
      )}
    </div>
  );
}

export const SearchInput = AdminSearchInput;

export function AdminStatusTabs<T extends string>({
  items,
  active,
  onChange,
  ariaLabel = "Filter by status",
}: {
  items: { key: T; label: string; count?: number }[];
  active: T;
  onChange: (key: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="adm-pill-tabs" role="group" aria-label={ariaLabel}>
      {items.map(item => (
        <button
          key={item.key}
          type="button"
          className="adm-pill-tab"
          aria-pressed={active === item.key}
          onClick={() => onChange(item.key)}
        >
          <span>{item.label}</span>
          {typeof item.count === "number" && <span className="adm-pill-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function AdminConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = true,
  disabled = false,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild disabled={disabled}>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="adm-dialog-overlay" />
        <Dialog.Content className="adm-dialog-content">
          <Dialog.Title className="adm-dialog-title">{title}</Dialog.Title>
          <Dialog.Description className="adm-dialog-desc">{description}</Dialog.Description>
          <div className="adm-dialog-actions">
            <Dialog.Close asChild>
              <Button type="button" variant="outline" size="sm">Cancel</Button>
            </Dialog.Close>
            <Button
              type="button"
              size="sm"
              className={destructive ? "adm-btn-danger" : undefined}
              onClick={() => {
                onConfirm();
                setOpen(false);
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const ConfirmationDialog = AdminConfirmDialog;

export function AdminState({ loading, error, retry, children }: {
  loading?: boolean; error?: unknown; retry?: () => void; children?: ReactNode;
}) {
  if (loading) return <div role="status" aria-label="Loading"><Skeleton className="h-24 w-full" /></div>;
  if (error) return (
    <div className="admin-message" role="alert">
      <strong>Couldn’t load or save data</strong>
      <p>{error instanceof Error ? error.message : "Please try again."}</p>
      {retry && <Button variant="outline" size="sm" onClick={retry}>Retry</Button>}
    </div>
  );
  return <>{children}</>;
}

export const LoadingState = AdminState;

export function AdminEmpty({ children }: { children: ReactNode }) {
  return <div className="admin-message admin-empty">{children}</div>;
}

export const EmptyState = AdminEmpty;

export function useAdminRefresh() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ["admin"] });
    void client.invalidateQueries({ queryKey: ["catalog"] });
    void client.invalidateQueries({ queryKey: ["cart"] });
  };
}
