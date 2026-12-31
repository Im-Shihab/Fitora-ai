import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("FITORA_PUBLIC_URL") ?? "https://fitorawear.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: corsHeaders });
const env = (name: string) => Deno.env.get(name)?.trim() ?? "";
const supabaseUrl = env("SUPABASE_URL");
const anonKey = env("SUPABASE_ANON_KEY");
const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
const storeId = env("SSLCOMMERZ_STORE_ID");
const storePassword = env("SSLCOMMERZ_STORE_PASSWORD");
const sandbox = env("SSLCOMMERZ_SANDBOX").toLowerCase() !== "false";
const gateway = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";

type ShippingAddress = { recipient_name: string; phone: string; address_line: string; city: string; district?: string };
type StartRequest = { requestId: string; shippingAddress: ShippingAddress; deliveryZone: string; items: { variant_id: string; quantity: number }[]; customerEmail?: string };

function adminDb() {
  if (!supabaseUrl || !serviceKey) throw new Error("The payment service is not configured.");
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function validateGatewayTransaction(valId: string) {
  const url = new URL(`${gateway}/validator/api/validationserverAPI.php`);
  url.searchParams.set("val_id", valId);
  url.searchParams.set("store_id", storeId);
  url.searchParams.set("store_passwd", storePassword);
  url.searchParams.set("format", "json");
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error("The payment provider could not validate this transaction.");
  return await response.json() as { status?: string; tran_id?: string; amount?: string; currency?: string; risk_level?: string | number };
}

async function recordValidatedPayment(valId: string, postedTranId: string) {
  const result = await validateGatewayTransaction(valId);
  if (!result.tran_id || result.tran_id !== postedTranId) throw new Error("Payment transaction reference did not match.");
  const db = adminDb();
  const { data: order, error } = await db.from("orders")
    .select("id,total_bdt,payment_status,payment_method,status,payment_transaction_id")
    .eq("payment_transaction_id", postedTranId).eq("payment_method", "online").maybeSingle();
  if (error || !order) throw new Error("Payment order could not be found.");
  if (order.payment_status === "paid") return order.id;
  if (order.status === "cancelled" || order.payment_status !== "pending") throw new Error("This order is no longer payable.");
  const amount = Number(result.amount);
  if (!Number.isFinite(amount) || Math.round(amount * 100) !== Math.round(Number(order.total_bdt) * 100) || result.currency !== "BDT")
    throw new Error("The validated amount or currency does not match the order.");
  const validated = result.status === "VALID" || result.status === "VALIDATED";
  const failed = ["FAILED","CANCELLED","UNATTEMPTED","EXPIRED"].includes(result.status ?? "");
  if (!validated && !failed) throw new Error("The payment is not in a final provider state.");
  if (validated && String(result.risk_level ?? "0") === "1") return order.id;
  const update = validated
    ? { payment_status: "paid", paid_at: new Date().toISOString() }
    : { payment_status: "failed" };
  const { error: updateError } = await db.from("orders").update(update)
    .eq("id", order.id).eq("payment_transaction_id", postedTranId).eq("payment_status", "pending");
  if (updateError) throw new Error("The validated payment status could not be saved.");
  return order.id;
}

function returnLocation(orderId: string, status: string) {
  const site = env("FITORA_PUBLIC_URL");
  if (!site) throw new Error("The payment return URL is not configured.");
  const url = new URL(`/fitora/orders/${encodeURIComponent(orderId)}/confirmation`, site);
  url.searchParams.set("payment", status);
  return url;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const mode = new URL(request.url).searchParams.get("mode") ?? "start";
  if (mode === "ready" && request.method === "GET") return json(200,{ready:Boolean(storeId&&storePassword&&env("FITORA_PUBLIC_URL"))});
  if (!["start","return","ipn"].includes(mode)) return json(404,{error:"Payment endpoint not found."});
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  if (!storeId || !storePassword || !env("FITORA_PUBLIC_URL")) return json(503, { error: "Online payment has not been configured by the merchant." });
  try {
    if (mode === "start") {
      if (!anonKey || !supabaseUrl) return json(503, { error: "The payment service is not configured." });
      const authorization = request.headers.get("authorization");
      if (!authorization?.startsWith("Bearer ")) return json(401, { error: "Sign in to continue." });
      const input = await request.json() as StartRequest;
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!input.requestId || !uuidPattern.test(input.requestId) || !input.shippingAddress || !input.deliveryZone || !Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50)
        return json(400, { error: "A valid checkout is required." });
      const customerEmail=input.customerEmail?.trim()??"";
      if (customerEmail.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail))
        return json(400,{error:"A valid customer email is required for the payment receipt."});
      const customerDb = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
      const { data: orderId, error } = await customerDb.rpc("fitora_create_online_order_once", {
        p_request_id: input.requestId, p_shipping_address: input.shippingAddress,
        p_delivery_zone: input.deliveryZone, p_items: input.items,
      });
      if (error || !orderId) return json(400, { error: error?.message ?? "Could not prepare this order." });
      const db = adminDb();
      const { data: order, error: readError } = await db.from("orders")
        .select("id,total_bdt,shipping_address,payment_status,status,payment_method,payment_transaction_id")
        .eq("id", orderId).maybeSingle();
      if (readError || !order || order.payment_method !== "online" || order.payment_status !== "pending" || order.status === "cancelled")
        return json(409, { error: "This order is no longer available for payment." });
      // Never overwrite an already-bound gateway transaction ID; otherwise a
      // valid IPN for the first payment attempt could no longer match the order.
      if (order.payment_transaction_id) {
        return json(409, { error: "A payment session was already started for this order. Check your order status before trying again." });
      }
      const address = order.shipping_address as Record<string, unknown>;
      const transactionId = `FT${crypto.randomUUID().replaceAll("-", "").slice(0, 26)}`;
      const site = env("FITORA_PUBLIC_URL");
      if (!site) return json(503, { error: "The payment return URL is not configured." });
      const callback = (outcome: string) => `${supabaseUrl}/functions/v1/fitora-payment?mode=return&outcome=${outcome}&order_id=${encodeURIComponent(order.id)}`;
      const { data: boundOrder, error: bindError } = await db.from("orders").update({ payment_transaction_id: transactionId })
        .eq("id", order.id).eq("payment_method", "online").eq("payment_status", "pending").neq("status", "cancelled")
        .is("payment_transaction_id", null)
        .select("id").maybeSingle();
      if (bindError || !boundOrder) return json(409, { error: "This order is no longer available for payment." });
      const form = new URLSearchParams({
        store_id: storeId, store_passwd: storePassword, total_amount: Number(order.total_bdt).toFixed(2),
        currency: "BDT", tran_id: transactionId, success_url: callback("success"),
        fail_url: callback("fail"), cancel_url: callback("cancel"), ipn_url: `${supabaseUrl}/functions/v1/fitora-payment?mode=ipn`,
        shipping_method: "YES", product_name: "Fitora fashion order", product_category: "Fashion", product_profile: "physical-goods",
        cus_name: String(address.recipient_name ?? "Fitora customer"), cus_email: customerEmail,
        cus_add1: String(address.address_line ?? "Bangladesh"), cus_city: String(address.city ?? "Bangladesh"),
        cus_postcode: String(address.postal_code ?? "1000"), cus_country: "Bangladesh", cus_phone: String(address.phone ?? ""),
        ship_name: String(address.recipient_name ?? "Fitora customer"), ship_add1: String(address.address_line ?? "Bangladesh"),
        ship_city: String(address.city ?? "Bangladesh"), ship_postcode: String(address.postal_code ?? "1000"), ship_country: "Bangladesh",
        value_a: String(order.id),
      });
      const response = await fetch(`${gateway}/gwprocess/v4/api.php`, { method: "POST", body: form, signal: AbortSignal.timeout(15_000) });
      if (!response.ok) return json(502, { error: "The payment provider could not start checkout." });
      const session = await response.json() as { status?: string; GatewayPageURL?: string };
      if (session.status !== "SUCCESS" || !session.GatewayPageURL) return json(502, { error: "The payment provider did not return a checkout session." });
      const gatewayUrl = new URL(session.GatewayPageURL);
      if (gatewayUrl.protocol !== "https:" || !["sandbox.sslcommerz.com", "securepay.sslcommerz.com"].includes(gatewayUrl.hostname))
        return json(502, { error: "The payment provider returned an invalid checkout URL." });
      return json(200, { orderId: order.id, gatewayUrl: gatewayUrl.href });
    }

    const form = new URLSearchParams(await request.text());
    const valId = form.get("val_id") ?? "";
    const tranId = form.get("tran_id") ?? "";
    if (!valId || !tranId) return json(400, { error: "Provider validation reference is missing." });
    const orderId = await recordValidatedPayment(valId, tranId);
    if (mode === "ipn") return json(200, { received: true });
    const result = await adminDb().from("orders").select("payment_status").eq("id", orderId).maybeSingle();
    const status = result.data?.payment_status === "paid" ? "success" : result.data?.payment_status === "pending" ? "pending" : "failed";
    return Response.redirect(returnLocation(orderId, status), 303);
  } catch (error) {
    if (mode === "return") {
      const orderId = new URL(request.url).searchParams.get("order_id");
      if (mode === "return" && orderId) return Response.redirect(returnLocation(orderId, "failed"), 303);
    }
    return json(400, { error: error instanceof Error ? error.message : "Payment request failed." });
  }
});
