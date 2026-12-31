import { useEffect, useRef, useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import "./messages.css";

export function MessageThread({ reader }: { reader: "customer" | "staff" }) {
  const messages = useMessagePreview(state => state.messages);
  const send = useMessagePreview(state => state.send);
  const markRead = useMessagePreview(state => state.markRead);
  const unread = unreadCount(messages, reader);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const read = () => { if (document.visibilityState === "visible") markRead(reader); };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [reader, unread, markRead]);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages.length]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!send(reader, body)) { setError("Enter a message of up to 5,000 characters."); return; }
    setBody(""); setError("");
  }
  return <div className="message-thread">
    <div className="message-log" ref={scroll} role="log" aria-label="Conversation" aria-live="polite">
      {!messages.length && <p className="message-empty">No messages yet. Start the conversation below.</p>}
      {messages.map(message => <article key={message.id} className={"message-bubble" + (message.sender === reader ? " message-own" : "")}>
        <strong>{message.sender === "staff" ? "Fitora staff" : "Customer"}</strong>
        <p>{message.body}</p>
        <time dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString("en-BD", {hour:"numeric",minute:"2-digit"})}</time>
      </article>)}
    </div>
    <form className="message-compose" onSubmit={submit}>
      <label htmlFor={"message-" + reader}>Message</label>
      <textarea id={"message-" + reader} value={body} maxLength={5000} rows={3} placeholder="Write a message…"
        onChange={e => {setBody(e.target.value);setError("");}} aria-invalid={!!error} />
      {error && <p role="alert" className="message-error">{error}</p>}
      <Button type="submit" disabled={!body.trim()}><Send size={16}/> Send message</Button>
    </form>
  </div>;
}

