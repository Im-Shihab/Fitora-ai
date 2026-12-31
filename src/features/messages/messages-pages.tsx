import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import { AdminHeading } from "@/features/admin/admin-ui";
import { MessageThread } from "./message-thread";
import "./messages.css";

export function CustomerMessagesPage() {
  const unread = useMessagePreview(state => unreadCount(state.messages, "customer"));
  return <div className="messages-page">
    <div className="page-kicker">Fitora / Account</div>
    <h1>Messages</h1>
    <p className="messages-intro">Conversation with Fitora staff {unread > 0 && <span className="message-count">{unread} unread</span>}</p>
    <p className="message-preview-note">Local preview only. Messages stay in this tab and reset on reload.</p>
    <MessageThread reader="customer" />
    <Link className="profile-orders-link" to="/fitora/account">Back to profile</Link>
  </div>;
}

export function StaffInboxPage() {
  const messages = useMessagePreview(state => state.messages);
  const unread = unreadCount(messages, "staff");
  const [selected, setSelected] = useState(false);
  const last = messages[messages.length - 1];
  return <div className="messages-page staff-inbox">
    <AdminHeading title="Staff inbox" description="Review customer conversations and reply." />
    <p className="message-preview-note">Local preview only. Messages stay in this tab and reset on reload.</p>
    <div className="inbox-layout">
      <aside className="inbox-list" aria-label="Conversations">
        <h2>Conversations {unread > 0 && <span className="message-count">{unread}</span>}</h2>
        {!last ? <p className="message-empty">No conversations yet.</p> :
          <button className="inbox-entry" aria-pressed={selected} onClick={() => setSelected(true)}>
            <MessageCircle size={19}/>
            <span><strong>Customer preview</strong><small>{last.body}</small></span>
            {unread > 0 && <span className="message-count" aria-label={unread + " unread"}>{unread}</span>}
          </button>}
      </aside>
      {selected && last ? <MessageThread reader="staff" /> :
        <div className="inbox-placeholder"><MessageCircle size={25}/><p>Select a conversation to read and reply.</p></div>}
    </div>
  </div>;
}

