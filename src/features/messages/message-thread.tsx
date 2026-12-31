import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/features/auth/auth-context";
import { markMessagesRead, messagesForCustomer, sendMessage, subscribeMessages, customerMessages } from "./message-data";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import "./messages.css";

export function MessageThread({ reader, customerId, context }: { reader: "customer" | "staff"; customerId?: string; context?: {productId?:string;orderId?:string} }) {
  const previewMessages = useMessagePreview(state => state.messages);
  const sendPreview = useMessagePreview(state => state.send);
  const markPreviewRead = useMessagePreview(state => state.markRead);
  const { user, loading: authLoading } = useAuth();
  const mode = useQuery({queryKey:["catalog","demo-mode"],queryFn:isDemoCatalog,staleTime:Infinity});
  const live = useQuery({
    queryKey:["messages","thread",reader,customerId],
    queryFn:async ({signal}) => reader === "customer" ? customerMessages(signal) : {userId:customerId!,messages:await messagesForCustomer(customerId!,signal)},
    enabled:!authLoading && !!user && user.emailVerified && mode.isSuccess && !mode.data && !!supabase && (reader === "customer" || !!customerId),
    retry:1,
  });
  const isLive = mode.isSuccess && !mode.data;
  const liveMessages = live.data?.messages ?? [];
  const unread = isLive
    ? liveMessages.filter(message => message.sender_kind !== reader && (reader === "customer" ? !message.customer_read_at : !message.staff_read_at)).length
    : unreadCount(previewMessages, reader);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const queryClient=useQueryClient();
  useEffect(() => {
    if (!isLive || !live.data?.userId) return;
    return subscribeMessages(live.data.userId,()=>void queryClient.invalidateQueries({queryKey:["messages"]}));
  },[isLive,live.data?.userId,queryClient]);
  useEffect(() => {
    if (!isLive || !live.data?.userId) return;
    const read=()=>{ if(document.visibilityState==="visible") void markMessagesRead(live.data!.userId)
      .then(()=>queryClient.invalidateQueries({queryKey:["messages"]})).catch(()=>undefined); };
    read(); document.addEventListener("visibilitychange",read);
    return()=>document.removeEventListener("visibilitychange",read);
  },[isLive,live.data?.userId,liveMessages.length,queryClient]);
  useEffect(() => { if(scroll.current) scroll.current.scrollTop=scroll.current.scrollHeight; },[liveMessages.length,previewMessages.length]);
  async function submit(event:FormEvent) {
    event.preventDefault(); setError("");
    if(isLive) {
      if(!live.data?.userId || !body.trim() || body.trim().length>5000) {setError("Enter a message of up to 5,000 characters.");return;}
      setBusy(true);
      try { await sendMessage(live.data.userId,reader,body,context); setBody(""); await queryClient.invalidateQueries({queryKey:["messages"]}); }
      catch(caught) {setError(caught instanceof Error?caught.message:"Message could not be sent.");}
      finally {setBusy(false);}
    } else {
      if(!sendPreview(reader,body)) {setError("Enter a message of up to 5,000 characters.");return;}
      setBody("");
    }
  }
  return <div className="message-thread">
    {isLive && live.isError && <p className="message-error" role="alert">Messages could not be loaded. Check your connection and permissions.</p>}
    <div className="message-log" ref={scroll} role="log" aria-label="Conversation" aria-live="polite">
      {isLive ? liveMessages.map(message=><article key={message.id} className={"message-bubble"+(message.sender_kind===reader?" message-own":"")}>
        <strong>{message.sender_kind==="staff"?"Fitora staff":"Customer"}</strong><p>{message.body}</p>
        <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString("en-BD",{hour:"numeric",minute:"2-digit"})}</time>
      </article>) : previewMessages.map(message=><article key={message.id} className={"message-bubble"+(message.sender===reader?" message-own":"")}>
        <strong>{message.sender==="staff"?"Fitora staff":"Customer"}</strong><p>{message.body}</p>
        <time dateTime={new Date(message.createdAt).toISOString()}>{new Date(message.createdAt).toLocaleTimeString("en-BD",{hour:"numeric",minute:"2-digit"})}</time>
      </article>)}
      {isLive && !live.isPending && liveMessages.length===0 && <p className="message-empty">No messages yet. Start the conversation below.</p>}
      {!isLive && !previewMessages.length && <p className="message-empty">No messages yet. Start the conversation below.</p>}
    </div>
    {unread>0 && <span className="sr-only">{unread} unread messages</span>}
    <form className="message-compose" onSubmit={submit}>
      <label htmlFor={"message-"+reader}>Message</label>
      <textarea id={"message-"+reader} value={body} maxLength={5000} rows={3} placeholder="Write a message…" onChange={e=>{setBody(e.target.value);setError("");}} aria-invalid={!!error}/>
      {error&&<p role="alert" className="message-error">{error}</p>}
      <Button type="submit" disabled={!body.trim()||busy||isLive&&live.isPending}><Send size={16}/>{busy?"Sending…":"Send message"}</Button>
    </form>
  </div>;
}
