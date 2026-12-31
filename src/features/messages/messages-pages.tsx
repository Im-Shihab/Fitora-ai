import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { useAuth } from "@/features/auth/auth-context";
import { supabase } from "@/lib/supabase";
import { AdminBadge, AdminHeading, AdminSearchInput } from "@/features/admin/admin-ui";
import { MessageThread } from "./message-thread";
import { customerMessages, staffMessages, subscribeMessages } from "./message-data";
import "./messages.css";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validUuid(value: string | null) {
  return value && UUID_PATTERN.test(value) ? value : undefined;
}

export function CustomerMessagesPage() {
  const [params] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const context = { productId: validUuid(params.get("product")), orderId: validUuid(params.get("order")) };
  const preview = useMessagePreview(state => state.messages);
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  // Share the same cache key as MessageThread so customer messages are fetched once.
  const live = useQuery({
    queryKey: ["messages", "thread", "customer", undefined],
    queryFn: ({ signal }) => customerMessages(signal),
    enabled: !authLoading && !!user && user.emailVerified && mode.isSuccess && !mode.data && !!supabase,
    retry: 1,
  });
  const unread = mode.data ? unreadCount(preview, "customer") : (live.data?.messages.filter(m => m.sender_kind === "staff" && !m.customer_read_at).length ?? 0);
  return <div className="messages-page">
    <div className="page-kicker">Fitora / Account</div>
    <h1>Messages</h1>
    <p className="messages-intro">Conversation with Fitora staff {unread > 0 && <span className="message-count">{unread} unread</span>}</p>
    {mode.data && <p className="message-preview-note">Local demo preview. Messages reset when the demo data is cleared.</p>}
    {!mode.data && live.isError && <p className="message-error" role="alert">Message service is unavailable. Please try again.</p>}
    <MessageThread reader="customer" context={context} />
    <Link className="profile-orders-link" to="/fitora/account">Back to profile</Link>
  </div>;
}

export function StaffInboxPage() {
  const { user, loading: authLoading } = useAuth();
  const messages = useMessagePreview(state => state.messages);
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const live = useQuery({
    queryKey: ["messages", "staff-inbox"],
    queryFn: ({ signal }) => staffMessages(signal),
    enabled: !authLoading && !!user && user.emailVerified && mode.isSuccess && !mode.data && !!supabase,
  });
  const [selected, setSelected] = useState("");
  const [threadSearch, setThreadSearch] = useState("");
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!mode.isSuccess || mode.data || !supabase) return;
    return subscribeMessages(undefined, () => {
      void queryClient.invalidateQueries({ queryKey: ["messages"] });
    });
  }, [queryClient, mode.isSuccess, mode.data]);
  const threads = useMemo(() => {
    const map = new Map<string, { last: (typeof live.data extends (infer T)[] | undefined ? T : never); unread: number }>();
    for (const message of live.data ?? []) {
      const found = map.get(message.user_id);
      map.set(message.user_id, {
        last: !found || message.created_at > found.last.created_at ? message : found.last,
        unread: (found?.unread ?? 0) + (message.sender_kind === "customer" && !message.staff_read_at ? 1 : 0),
      });
    }
    const q = threadSearch.trim().toLowerCase();
    return [...map.entries()]
      .filter(([customerId, thread]) => !q || `${customerId} ${thread.last.body}`.toLowerCase().includes(q))
      .sort((a, b) => b[1].last.created_at.localeCompare(a[1].last.created_at));
  }, [live.data, threadSearch]);
  const unread = mode.data ? unreadCount(messages, "staff") : threads.reduce((n, [, t]) => n + t.unread, 0);
  const last = messages[messages.length - 1];
  return <div className="admin-page staff-inbox">
    <AdminHeading title="Inbox" description="Review customer conversations, filter threads, and reply in real time." />
    {mode.data && <p className="message-preview-note">Local demo preview. Messages reset when the demo data is cleared.</p>}
    {!mode.data && live.isError && <p className="message-error" role="alert">Inbox could not be loaded. Check your staff access.</p>}
    <div className="inbox-layout">
      <aside className="inbox-list" aria-label="Conversations">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>Conversations</h2>
          {unread > 0 && <AdminBadge tone="brand">{unread} unread</AdminBadge>}
        </div>
        <div style={{ marginBottom: 10 }}>
          <AdminSearchInput value={threadSearch} onChange={setThreadSearch} placeholder="Search conversations…" ariaLabel="Search conversations" />
        </div>
        {!mode.data ? threads.length === 0 ? <p className="message-empty">No conversations yet.</p> : threads.map(([customerId, thread]) => <button key={customerId} className="inbox-entry" aria-pressed={selected === customerId} onClick={() => setSelected(customerId)}>
          <MessageCircle size={19} /><span><strong>Customer · {customerId.slice(0, 8)}</strong><small>{thread.last.body}</small></span>
          {thread.unread > 0 && <span className="message-count" aria-label={thread.unread + " unread"}>{thread.unread}</span>}
        </button>) : !last ? <p className="message-empty">No conversations yet.</p> :
          <button className="inbox-entry" aria-pressed={selected === "preview"} onClick={() => setSelected("preview")}>
            <MessageCircle size={19} />
            <span><strong>Customer preview</strong><small>{last.body}</small></span>
            {unread > 0 && <span className="message-count" aria-label={unread + " unread"}>{unread}</span>}
          </button>}
      </aside>
      {mode.data && selected && last ? <MessageThread reader="staff" /> : !mode.data && selected ? <MessageThread reader="staff" customerId={selected} /> :
        <div className="inbox-placeholder"><MessageCircle size={25} /><p>Select a conversation to read and reply.</p></div>}
    </div>
  </div>;
}
