import { createClient } from "npm:@supabase/supabase-js@2";
import { buildPushPayload } from "npm:@block65/webcrypto-web-push@2.0.0";

const APP_ORIGIN = "https://45p9f657cn-dot.github.io";
const APP_URL = APP_ORIGIN + "/mackary-finance/";
const encoder = new TextEncoder();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const allowedPushHost = (host: string) =>
  host === "fcm.googleapis.com" ||
  host === "web.push.apple.com" ||
  host.endsWith(".push.services.mozilla.com") ||
  host.endsWith(".notify.windows.com");

function corsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, apikey, x-reminder-cron-secret",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (origin === APP_ORIGIN) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(request: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(request.headers.get("Origin")) });
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
}

function deviceToken(request: Request) {
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(request.headers.get("Authorization") || "");
  return match?.[1] || null;
}

function validSubscription(subscription: any) {
  if (!subscription || typeof subscription !== "object") return false;
  try {
    const endpoint = new URL(subscription.endpoint);
    return endpoint.protocol === "https:" &&
      allowedPushHost(endpoint.hostname) &&
      typeof subscription.keys?.p256dh === "string" &&
      typeof subscription.keys?.auth === "string";
  } catch {
    return false;
  }
}

function cleanPlan(value: any) {
  if (!Array.isArray(value) || value.length > 400) return null;
  const plan = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || !datePattern.test(item.remindOn)) return null;
    const remindOn = String(item.remindOn);
    if (new Date(remindOn + "T00:00:00Z").toISOString().slice(0, 10) !== remindOn) return null;
    const id = String(item.id || "");
    const title = String(item.title || "").trim();
    const body = String(item.body || "").trim();
    if (!id || id.length > 100 || !title || title.length > 80 || !body || body.length > 180) return null;
    plan.push({ id, remindOn, title, body });
  }
  return plan;
}

async function sendPush(subscription: any, title: string, body: string, tag = "mackary-finance-reminder") {
  const publicKey = Deno.env.get("VAPID_SERVER_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_SERVER_PRIVATE_KEY");
  if (!publicKey || !privateKey) throw new Error("Push service keys are not configured.");
  const payload = await buildPushPayload({
    data: JSON.stringify({ title, body, tag, url: APP_URL }),
    options: { ttl: 86400 },
  }, subscription, {
    subject: Deno.env.get("VAPID_SUBJECT") || APP_URL,
    publicKey,
    privateKey,
  });
  return await fetch(subscription.endpoint, payload);
}

function lusakaDate() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Lusaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find(part => part.type === type)!.value;
  return get("year") + "-" + get("month") + "-" + get("day");
}

async function deleteDevice(tokenHash: string) {
  await admin.from("phone_reminder_devices").delete().eq("token_hash", tokenHash);
}

async function handle(request: Request) {
  const origin = request.headers.get("Origin");
  const url = new URL(request.url);
  const route = url.pathname.split("/functions/v1/reminders").pop() || "/";

  if (request.method === "OPTIONS") {
    if (origin !== APP_ORIGIN) return json(request, { error: "Origin not allowed." }, 403);
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (origin && origin !== APP_ORIGIN) return json(request, { error: "Origin not allowed." }, 403);

  if (request.method === "GET" && route === "/config") {
    const publicKey = Deno.env.get("VAPID_SERVER_PUBLIC_KEY");
    if (!publicKey) return json(request, { error: "Push service is not configured." }, 503);
    return json(request, { publicKey });
  }

  if (route === "/device" && request.method === "POST") {
    const token = deviceToken(request);
    if (!token) return json(request, { error: "Device authorization is missing." }, 401);
    const raw = await request.text();
    if (raw.length > 50000) return json(request, { error: "Reminder data is too large." }, 413);
    let data: any;
    try { data = JSON.parse(raw); } catch { return json(request, { error: "Invalid request." }, 400); }
    const reminders = cleanPlan(data.reminders);
    if (!validSubscription(data.subscription) || !reminders) {
      return json(request, { error: "Invalid notification settings." }, 400);
    }
    const tokenHash = await hashToken(token);
    const { error } = await admin.from("phone_reminder_devices").upsert({
      token_hash: tokenHash,
      subscription: data.subscription,
      reminder_plan: reminders,
      updated_at: new Date().toISOString(),
    }, { onConflict: "token_hash" });
    if (error) throw error;
    await admin.from("phone_reminder_sent")
      .delete().eq("token_hash", tokenHash)
      .lt("sent_at", new Date(Date.now() - 90 * 86400000).toISOString());
    return json(request, { ok: true, reminders: reminders.length });
  }

  if (route === "/device" && request.method === "DELETE") {
    const token = deviceToken(request);
    if (!token) return json(request, { error: "Device authorization is missing." }, 401);
    await deleteDevice(await hashToken(token));
    return json(request, { ok: true });
  }

  if (route === "/test" && request.method === "POST") {
    const token = deviceToken(request);
    if (!token) return json(request, { error: "Device authorization is missing." }, 401);
    const tokenHash = await hashToken(token);
    const { data, error } = await admin.from("phone_reminder_devices")
      .select("subscription").eq("token_hash", tokenHash).maybeSingle();
    if (error) throw error;
    if (!data) return json(request, { error: "Enable phone reminders first." }, 404);
    const result = await sendPush(data.subscription, "MACKARY FINANCE", "Phone reminders are ready.", "mackary-finance-test");
    if (result.status === 404 || result.status === 410) {
      await deleteDevice(tokenHash);
      return json(request, { error: "This phone subscription expired. Enable reminders again." }, 410);
    }
    if (!result.ok) return json(request, { error: "The push service could not send a test notification." }, 502);
    return json(request, { ok: true });
  }

  if (route === "/send-due" && request.method === "POST") {
    const expected = Deno.env.get("REMINDER_CRON_SECRET") || "";
    const supplied = request.headers.get("x-reminder-cron-secret") || "";
    if (!expected || supplied.length !== expected.length) return json(request, { error: "Unauthorized." }, 401);
    let mismatch = 0;
    for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
    if (mismatch !== 0) return json(request, { error: "Unauthorized." }, 401);
    const today = lusakaDate();
    const { data: devices, error } = await admin.from("phone_reminder_devices")
      .select("token_hash, subscription, reminder_plan").limit(1000);
    if (error) throw error;
    let sent = 0;
    for (const device of devices || []) {
      const reminders = Array.isArray(device.reminder_plan) ? device.reminder_plan : [];
      for (const reminder of reminders.filter((item: any) => item.remindOn === today)) {
        const { error: claimError } = await admin.from("phone_reminder_sent").insert({
          token_hash: device.token_hash,
          reminder_id: reminder.id,
          remind_on: today,
        });
        if (claimError) continue;
        try {
          const result = await sendPush(device.subscription, reminder.title, reminder.body, reminder.id);
          if (result.status === 404 || result.status === 410) {
            await deleteDevice(device.token_hash);
            break;
          }
          if (!result.ok) {
            await admin.from("phone_reminder_sent").delete()
              .eq("token_hash", device.token_hash).eq("reminder_id", reminder.id).eq("remind_on", today);
          } else sent++;
        } catch (error) {
          await admin.from("phone_reminder_sent").delete()
            .eq("token_hash", device.token_hash).eq("reminder_id", reminder.id).eq("remind_on", today);
          console.error("Push delivery failed", error);
        }
      }
    }
    await admin.from("phone_reminder_sent")
      .delete().lt("sent_at", new Date(Date.now() - 90 * 86400000).toISOString());
    return json(request, { ok: true, sent, date: today });
  }

  return json(request, { error: "Not found." }, 404);
}

Deno.serve(async (request: Request) => {
  try {
    return await handle(request);
  } catch (error) {
    console.error("Reminder service error", error);
    return json(request, { error: "Reminder service error." }, 500);
  }
});
