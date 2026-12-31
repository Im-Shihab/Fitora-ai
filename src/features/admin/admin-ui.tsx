import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import "./admin.css";

export function AdminHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="admin-heading"><div><div className="page-kicker">Fitora / Management</div>
    <h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
export function AdminState({ loading, error, retry, children }: {
  loading?: boolean; error?: unknown; retry?: () => void; children?: ReactNode;
}) {
  if (loading) return <div role="status" aria-label="Loading"><Skeleton className="h-24 w-full" /></div>;
  if (error) return <div className="admin-message" role="alert"><strong>Couldn’t load or save data</strong>
    <p>{error instanceof Error ? error.message : "Please try again."}</p>{retry && <Button variant="outline" onClick={retry}>Retry</Button>}</div>;
  return <>{children}</>;
}
export function AdminEmpty({ children }: { children: ReactNode }) {
  return <div className="admin-message">{children}</div>;
}
export function useAdminRefresh() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({queryKey:["admin"]});
    void client.invalidateQueries({queryKey:["catalog"]});
    void client.invalidateQueries({queryKey:["cart"]});
  };
}

