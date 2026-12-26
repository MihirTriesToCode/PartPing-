// scripts/smoke-staging.mjs
// Run from the project root:  node scripts/smoke-staging.mjs
// Reads .env.local, tests every layer the app depends on and prints which one is broken.
// It never prints keys. It creates one throwaway test user and deletes it again.

import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnv(file = ".env.local") {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = { ...loadEnv(), ...process.env };
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;

const results = [];
let failed = 0;

async function step(name, fn) {
  try {
    const r = await fn();
    const status = r && r.warn ? "WARN" : "PASS";
    results.push([status, name, (r && (r.warn || r.detail)) || ""]);
  } catch (e) {
    failed++;
    const msg = (e && e.message ? e.message : String(e)).slice(0, 220);
    results.push(["FAIL", name, msg]);
  }
}

const mk = (key) =>
  createClient(URL_, key, { auth: { autoRefreshToken: false, persistSession: false } });

await step("Env: Supabase URL looks right (https://<ref>.supabase.co, nothing after)", async () => {
  if (!URL_) throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
  if (!/^https:\/\/[a-z0-9]{15,30}\.supabase\.co$/.test(URL_))
    throw new Error(`Bad URL format: ${URL_} (no trailing slash, no /rest/v1)`);
  if (!ANON) throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is missing");
  if (!SERVICE) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  return { detail: URL_ };
});

if (failed) {
  report();
  process.exit(1);
}

await step("Auth settings (providers, confirm email)", async () => {
  const res = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: ANON } });
  if (!res.ok) throw new Error(`HTTP ${res.status} from /auth/v1/settings`);
  const s = await res.json();
  const email = s?.external?.email;
  const google = s?.external?.google;
  const autoconfirm = s?.mailer_autoconfirm;
  const detail = `email=${email ? "on" : "OFF"}, google=${google ? "on" : "off"}, confirm-email=${
    autoconfirm ? "OFF (good)" : "ON"
  }`;
  if (!email) throw new Error(detail + " -> enable the Email provider");
  if (!autoconfirm)
    return {
      warn: detail + " -> turn OFF 'Confirm email' in Authentication > Providers > Email, or sign-ups get no session",
    };
  return { detail };
});

const admin = mk(SERVICE);
const anon = mk(ANON);

await step("Storage buckets exist: drafts, part-photos", async () => {
  const { data, error } = await admin.storage.listBuckets();
  if (error) throw error;
  const names = (data || []).map((b) => b.name);
  const missing = ["drafts", "part-photos"].filter((n) => !names.includes(n));
  if (missing.length) throw new Error(`Missing bucket(s): ${missing.join(", ")} -> migration 0004 / 0010 not applied`);
  return { detail: names.join(", ") };
});

for (const bucket of ["drafts", "part-photos"]) {
  await step(`Storage upload works: ${bucket}`, async () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64"
    );
    const p = `smoke-${Date.now()}.png`;
    const up = await admin.storage.from(bucket).upload(p, png, { contentType: "image/png" });
    if (up.error) throw up.error;
    await admin.storage.from(bucket).remove([p]);
    return { detail: "ok" };
  });
}

for (const table of [
  "organizations",
  "listings",
  "requests",
  "request_targets",
  "responses",
  "orders",
  "request_events",
  "pickup_points",
]) {
  await step(`Table reachable: ${table}`, async () => {
    const { count, error } = await admin.from(table).select("*", { count: "exact", head: true });
    if (error) throw error;
    if (table === "pickup_points" && !count)
      return { warn: "0 rows -> run supabase/seed.sql (accepting an offer needs a hub)" };
    if (table === "organizations" && !count)
      return { warn: "0 rows -> run supabase/seed.sql for demo suppliers" };
    return { detail: `${count} rows` };
  });
}

await step("Migration 0012 applied (is_request_party exists)", async () => {
  const { error } = await admin.rpc("is_request_party", {
    p_request_id: "00000000-0000-0000-0000-000000000000",
  });
  if (error) throw error;
  return { detail: "ok" };
});

await step("get_request_reach works for the server (service role)", async () => {
  const { data, error } = await admin.rpc("get_request_reach", {
    p_category: "Bearings",
    p_lat: 21.1167,
    p_lng: 78.9936,
    p_radius: 10,
    p_query: null,
  });
  if (error) throw error;
  return { detail: `band=${data}` };
});

await step("Anon can call get_market_pulse", async () => {
  const { error } = await anon.rpc("get_market_pulse");
  if (error) throw error;
  return { detail: "ok" };
});

await step("Sign-up -> session -> RPC round trip (the exact UI path)", async () => {
  const email = `smoke.${Date.now()}@example.com`;
  const password = "Smoke-test-123456";
  const su = await anon.auth.signUp({ email, password });
  if (su.error) throw su.error;
  const userId = su.data.user?.id;
  try {
    if (!su.data.session)
      throw new Error("Sign-up worked but returned NO session -> 'Confirm email' is still ON in this project");
    const { error } = await anon.rpc("current_org_id");
    if (error) throw error;
    return { detail: "sign-up, session and authenticated RPC all work" };
  } finally {
    if (userId) await admin.auth.admin.deleteUser(userId).catch(() => {});
  }
});

await step("Gemini model reachable", async () => {
  const key = env.GEMINI_API_KEY;
  const model = env.GEMINI_MODEL;
  if (!key) throw new Error("GEMINI_API_KEY is missing");
  if (!model) throw new Error("GEMINI_MODEL is missing");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}?key=${encodeURIComponent(key)}`
  );
  if (!res.ok) {
    let m = "";
    try {
      m = (await res.json())?.error?.message || "";
    } catch {}
    throw new Error(`HTTP ${res.status} for model "${model}" ${m}`.slice(0, 200));
  }
  return { detail: `${model} ok` };
});

await step("HUB_PIN set (6 digits)", async () => {
  if (!/^\d{6}$/.test(env.HUB_PIN || "")) return { warn: "HUB_PIN missing or not 6 digits -> /hub will not work" };
  return { detail: "ok" };
});

report();
process.exit(failed ? 1 : 0);

function report() {
  const icon = { PASS: "PASS", WARN: "WARN", FAIL: "FAIL" };
  console.log("\n=== PartPing staging smoke test ===");
  for (const [s, name, detail] of results) {
    console.log(`${icon[s]}  ${name}${detail ? "\n        " + detail : ""}`);
  }
  console.log(`\n${failed ? failed + " check(s) FAILED. Fix the first FAIL above and run again." : "No failures."}\n`);
}
