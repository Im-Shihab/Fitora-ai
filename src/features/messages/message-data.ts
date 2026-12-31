import { supabase } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type MessageRow = Tables<"messages">;
function db() {
  if (!supabase) throw new Error("Messaging is not configured.");
  return supabase;
}
export async function ownProfileId() {
  const {data,error}=await db().rpc("fitora_ensure_profile");
  if(error || !data) throw new Error("Could not load your account profile.");
  return data;
}
export async function customerMessages(signal?: AbortSignal) {
  const userId=await ownProfileId();
  const {data,error}=await db().from("messages").select("*").eq("user_id",userId).order("created_at").abortSignal(signal!);
  if(error) throw new Error(error.message);
  return { userId, messages:data ?? [] };
}
export async function messagesForCustomer(customerId:string, signal?:AbortSignal) {
  const {data,error}=await db().from("messages").select("*").eq("user_id",customerId).order("created_at").abortSignal(signal!);
  if(error) throw new Error(error.message);
  return data ?? [];
}
export async function staffMessages(signal?: AbortSignal) {
  const {data,error}=await db().from("messages").select("*").order("created_at",{ascending:false}).limit(1000).abortSignal(signal!);
  if(error) throw new Error(error.message);
  return data ?? [];
}
export async function sendMessage(customerId:string, sender:"customer"|"staff", body:string, context?:{productId?:string;orderId?:string}) {
  const clean=body.trim();
  if(!clean || clean.length>5000) throw new Error("Enter a message of up to 5,000 characters.");
  const senderId=await ownProfileId();
  const {data,error}=await db().from("messages").insert({
    user_id:customerId, sender_id:senderId, sender_kind:sender, body:clean,
    product_id:context?.productId??null, order_id:context?.orderId??null,
  }).select("*").single();
  if(error || !data) throw new Error(error?.message ?? "Message could not be sent.");
  return data;
}
export async function markMessagesRead(customerId:string) {
  const {error}=await db().rpc("fitora_mark_messages_read",{p_customer_id:customerId});
  if(error) throw new Error(error.message);
}
export function subscribeMessages(customerId:string|undefined, onChange:()=>void) {
  if(!supabase) return () => undefined;
  const channel=supabase.channel(customerId ? `fitora-messages-${customerId}` : "fitora-staff-messages")
    .on("postgres_changes",{event:"*",schema:"public",table:"messages",...(customerId?{filter:`user_id=eq.${customerId}`}:{})},onChange)
    .subscribe();
  return () => { void supabase!.removeChannel(channel); };
}
