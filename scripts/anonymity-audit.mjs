/**
 * Double-Blind Anonymity Audit for PartPing (Supabase).
 *
 * How to set up test users (one-time on staging):
 * 1. Create two auth users in Supabase Auth (or sign up via /login):
 *      - AUDIT_BUYER_EMAIL / AUDIT_BUYER_PASSWORD
 *      - AUDIT_SUPPLIER_EMAIL / AUDIT_SUPPLIER_PASSWORD
 * 2. Complete /onboarding for both users (each needs an organization within 10 km
 *    of the other, e.g. both in Hingna MIDC, with distinct org name, contact name,
 *    and 10-digit Indian mobile).
 * 3. Add to .env.local (never commit):
 *      AUDIT_BUYER_EMAIL=buyer@example.com
 *      AUDIT_BUYER_PASSWORD=...
 *      AUDIT_SUPPLIER_EMAIL=supplier@example.com
 *      AUDIT_SUPPLIER_PASSWORD=...
 * 4. Run: npm run audit:anonymity
 */

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUYER_EMAIL = process.env.AUDIT_BUYER_EMAIL;
const BUYER_PASSWORD = process.env.AUDIT_BUYER_PASSWORD;
const SUPPLIER_EMAIL = process.env.AUDIT_SUPPLIER_EMAIL;
const SUPPLIER_PASSWORD = process.env.AUDIT_SUPPLIER_PASSWORD;

const SEEDED_ORG_NAMES = [
  "Vidarbha Precision Gears & Bearings",
  "Nagpur Pneumatic & Hydraulic Works",
  "Deccan Auto Forgings Pvt Ltd",
  "Shree Ganesh Switchgear & Automation",
  "Central India Mill Stores",
  "MIHAN Aero-Tech Maintenance Hub",
  "Orange City Logistics & Cold Chain",
  "Satpura Controls & Sensors",
  "Wardha Road Drive & Belt House",
  "Butibori Spinning & Textile Mills",
  "Mahakoshal Bearing & Seal Mart",
  "Kaveri Motor Rewinding & Panel Repair",
  "Kalmeshwar Agro-Extrusion Plant",
  "Narmada Industrial Spares",
  "Shakti CNC & Spindle Service",
];

const SEEDED_PHONES = Array.from({ length: 15 }, (_, i) =>
  `+9198230110${String(i + 1).padStart(2, "0")}`
);

const results = [];
function record(scope, check, passed, detail = "") {
  results.push({ scope, check, status: passed ? "PASS" : "FAIL", detail });
}

function deepScanForSecrets(payload, forbiddenValues, label) {
  const hay = JSON.stringify(payload ?? "").toLowerCase();
  const hits = [];
  for (const val of forbiddenValues) {
    if (!val || typeof val !== "string" || val.trim().length < 3) continue;
    if (hay.includes(val.trim().toLowerCase())) {
      hits.push(val);
    }
  }
  return {
    passed: hits.length === 0,
    detail: hits.length > 0 ? `${label} leaked: ${hits.join(", ")}` : "clean",
  };
}

function isDeniedOrEmpty(res) {
  if (res.error) {
    // Do not treat invalid URL/path errors (e.g. PGRST125) as a security PASS.
    if (res.error.code === "PGRST125") return false;
    return true;
  }
  if (!res.data) return true;
  if (Array.isArray(res.data)) return res.data.length === 0;
  return false;
}

async function run() {
  if (
    !SUPABASE_URL ||
    !SUPABASE_ANON_KEY ||
    !SERVICE_ROLE_KEY ||
    SUPABASE_URL.includes("your-project-ref")
  ) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
    process.exit(1);
  }

  const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // =========================================================================
  // 1. ANON CHECKS
  // =========================================================================
  const tablesToCheck = [
    "organizations",
    "listings",
    "requests",
    "request_targets",
    "responses",
    "orders",
    "public_listings_view",
  ];

  for (const table of tablesToCheck) {
    const res = await anon.from(table).select("*");
    record(
      "ANON",
      `SELECT * FROM ${table}`,
      isDeniedOrEmpty(res),
      res.error ? `denied (${res.error.code})` : `rows=${res.data?.length ?? 0}`
    );
  }

  for (const bucket of ["drafts", "part-photos"]) {
    const res = await anon.storage.from(bucket).list();
    record(
      "ANON",
      `storage.list(${bucket})`,
      isDeniedOrEmpty(res),
      res.error ? `denied (${res.error.message})` : `files=${res.data?.length ?? 0}`
    );
  }

  const oldRpcs = [
    ["find_nearby_orgs", { request_id: "00000000-0000-0000-0000-000000000000" }],
    ["get_incoming_targets", { p_org_id: "00000000-0000-0000-0000-000000000000" }],
    ["get_request_responses", { p_request_id: "00000000-0000-0000-0000-000000000000" }],
    ["get_accepted_contacts", { p_request_id: "00000000-0000-0000-0000-000000000000" }],
    ["search_nearby_stock", { p_query: null, p_category: null }],
    ["preview_nearby_stock", { p_lat: 21.1167, p_lng: 78.9936, p_category: "Bearings" }],
  ];

  for (const [fn, args] of oldRpcs) {
    const res = await anon.rpc(fn, args);
    record(
      "ANON",
      `RPC ${fn}()`,
      Boolean(res.error),
      res.error ? `denied (${res.error.code})` : `UNEXPECTED SUCCESS`
    );
  }

  const anonReachRes = await anon.rpc("get_request_reach", {
    p_category: "Bearings",
    p_lat: 21.1167,
    p_lng: 78.9936,
    p_radius: 10,
    p_query: null,
  });
  record(
    "ANON",
    "RPC get_request_reach() denied",
    Boolean(anonReachRes.error),
    anonReachRes.error ? `denied (${anonReachRes.error.code})` : "UNEXPECTED SUCCESS"
  );

  const anonDraftInsert = await anon.storage
    .from("drafts")
    .upload(`audit-${Date.now()}.txt`, new Uint8Array([1, 2, 3]), {
      contentType: "text/plain",
      upsert: false,
    });
  record(
    "ANON",
    "storage.upload(drafts) denied",
    Boolean(anonDraftInsert.error),
    anonDraftInsert.error ? `denied (${anonDraftInsert.error.message})` : "UNEXPECTED SUCCESS"
  );

  if (!BUYER_EMAIL || !BUYER_PASSWORD || !SUPPLIER_EMAIL || !SUPPLIER_PASSWORD) {
    console.table(results);
    console.error(
      "\nMissing AUDIT_BUYER_EMAIL/PASSWORD or AUDIT_SUPPLIER_EMAIL/PASSWORD in .env.local.\n" +
        "See the header comment in scripts/anonymity-audit.mjs for setup steps."
    );
    process.exit(1);
  }

  // =========================================================================
  // 2. SIGN IN BUYER & SUPPLIER
  // =========================================================================
  const buyer = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const supplier = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: buyerAuth, error: bErr } = await buyer.auth.signInWithPassword({
    email: BUYER_EMAIL,
    password: BUYER_PASSWORD,
  });
  if (bErr || !buyerAuth.user) {
    throw new Error(`Buyer sign-in failed: ${bErr?.message}`);
  }

  const { data: supplierAuth, error: sErr } =
    await supplier.auth.signInWithPassword({
      email: SUPPLIER_EMAIL,
      password: SUPPLIER_PASSWORD,
    });
  if (sErr || !supplierAuth.user) {
    throw new Error(`Supplier sign-in failed: ${sErr?.message}`);
  }

  const { data: buyerOrg } = await admin
    .from("organizations")
    .select("*")
    .eq("owner_id", buyerAuth.user.id)
    .single();
  const { data: supplierOrg } = await admin
    .from("organizations")
    .select("*")
    .eq("owner_id", supplierAuth.user.id)
    .single();

  if (!buyerOrg || !supplierOrg) {
    throw new Error("Both audit users must complete /onboarding first.");
  }

  // Check authenticated table reads (own rows only) & old RPC denials
  for (const [role, client, ownOrg] of [
    ["BUYER", buyer, buyerOrg],
    ["SUPPLIER", supplier, supplierOrg],
  ]) {
    const orgsRes = await client.from("organizations").select("id");
    const onlyOwnOrg =
      !orgsRes.error &&
      (orgsRes.data ?? []).every((row) => row.id === ownOrg.id);
    record(role, "SELECT organizations (own only)", onlyOwnOrg, `rows=${orgsRes.data?.length ?? 0}`);

    const listingsRes = await client.from("listings").select("org_id");
    const onlyOwnListings =
      !listingsRes.error &&
      (listingsRes.data ?? []).every((row) => row.org_id === ownOrg.id);
    record(role, "SELECT listings (own only)", onlyOwnListings, `rows=${listingsRes.data?.length ?? 0}`);

    const ordersRes = await client.from("orders").select("*");
    record(
      role,
      "SELECT orders denied",
      Boolean(ordersRes.error),
      ordersRes.error ? `denied (${ordersRes.error.code})` : `UNEXPECTED SUCCESS (rows=${ordersRes.data?.length ?? 0})`
    );

    const reachRes = await client.rpc("get_request_reach", {
      p_category: "Bearings",
      p_lat: 21.1167,
      p_lng: 78.9936,
      p_radius: 10,
      p_query: null,
    });
    record(
      role,
      "RPC get_request_reach() denied",
      Boolean(reachRes.error),
      reachRes.error ? `denied (${reachRes.error.code})` : "UNEXPECTED SUCCESS"
    );

    for (const [fn, args] of oldRpcs) {
      const res = await client.rpc(fn, args);
      record(
        role,
        `old RPC ${fn}() denied`,
        Boolean(res.error),
        res.error ? `denied (${res.error.code})` : "UNEXPECTED SUCCESS"
      );
    }

    const insReq = await client.from("requests").insert({
      requester_org_id: ownOrg.id,
      title: "audit-block-test",
      category: "Bearings",
    });
    record(role, "direct INSERT requests denied", Boolean(insReq.error), insReq.error?.code ?? "ALLOWED");

    const insTgt = await client.from("request_targets").insert({
      request_id: "00000000-0000-0000-0000-000000000000",
      org_id: ownOrg.id,
      match_reason: "category",
    });
    record(role, "direct INSERT request_targets denied", Boolean(insTgt.error), insTgt.error?.code ?? "ALLOWED");

    const insResp = await client.from("responses").insert({
      request_id: "00000000-0000-0000-0000-000000000000",
      org_id: ownOrg.id,
      status: "cant_help",
    });
    record(role, "direct INSERT responses denied", Boolean(insResp.error), insResp.error?.code ?? "ALLOWED");
  }

  // =========================================================================
  // 3. END-TO-END DOUBLE-BLIND FLOW + DEEP JSON LEAK SCAN
  // =========================================================================
  const supplierSecrets = [
    supplierOrg.id,
    supplierOrg.owner_id,
    supplierOrg.name,
    supplierOrg.contact_name,
    supplierOrg.phone,
    supplierOrg.address,
    supplierOrg.industrial_area,
    ...SEEDED_ORG_NAMES,
    ...SEEDED_PHONES,
  ];

  const buyerSecrets = [
    buyerOrg.id,
    buyerOrg.owner_id,
    buyerOrg.name,
    buyerOrg.contact_name,
    buyerOrg.phone,
    buyerOrg.address,
    buyerOrg.industrial_area,
    ...SEEDED_ORG_NAMES,
    ...SEEDED_PHONES,
  ];

  let createdRequestId = null;

  try {
    // create_request (buyer)
    const { data: createdRows, error: crErr } = await buyer.rpc("create_request", {
      p_title: "Audit SKF 6205 Bearing",
      p_category: "Bearings",
      p_specs: { brand: "SKF", model: "6205" },
      p_quantity: 2,
      p_urgency: "critical",
      p_radius_km: 25,
    });
    if (crErr || !createdRows?.[0]) {
      throw new Error(`create_request failed: ${crErr?.message}`);
    }
    createdRequestId = createdRows[0].request_id;
    record("FLOW", "create_request returns reach_band", ["none", "few", "several"].includes(createdRows[0].reach_band), createdRows[0].reach_band);

    // Ensure supplier is targeted (even if >15 seeded orgs closer)
    await admin.from("request_targets").upsert(
      {
        request_id: createdRequestId,
        org_id: supplierOrg.id,
        match_reason: "category",
      },
      { onConflict: "request_id,org_id" }
    );

    // get_my_incoming (supplier)
    const { data: incoming, error: incErr } = await supplier.rpc("get_my_incoming");
    if (incErr) throw new Error(`get_my_incoming failed: ${incErr.message}`);
    const incScan = deepScanForSecrets(incoming, buyerSecrets, "get_my_incoming");
    record("FLOW", "get_my_incoming leak scan", incScan.passed, incScan.detail);

    // respond_to_request (supplier) with embedded phone & email in note
    const { data: responseId, error: respErr } = await supplier.rpc("respond_to_request", {
      p_request_id: createdRequestId,
      p_status: "have_it",
      p_price: 450,
      p_quantity: 2,
      p_mode: "sell",
      p_condition: "new",
      p_eta_minutes: 22,
      p_note: "call me on 98765 43210 or mail test@example.com",
      p_add_to_stock: false,
    });
    if (respErr || !responseId) {
      throw new Error(`respond_to_request failed: ${respErr?.message}`);
    }
    record("FLOW", "respond_to_request", true, `id=${responseId.slice(0, 8)}`);

    // get_request_offers (buyer)
    const { data: offers, error: offErr } = await buyer.rpc("get_request_offers", {
      p_request_id: createdRequestId,
    });
    if (offErr || !offers?.length) {
      throw new Error(`get_request_offers failed: ${offErr?.message}`);
    }
    const offScan = deepScanForSecrets(offers, supplierSecrets, "get_request_offers");
    record("FLOW", "get_request_offers leak scan", offScan.passed, offScan.detail);

    const noteText = offers[0].note ?? "";
    const scrubberPassed =
      !noteText.includes("98765 43210") &&
      !noteText.includes("test@example.com") &&
      noteText.includes("[hidden]");
    record("FLOW", "scrub_contact_info masks phone & email", scrubberPassed, `note="${noteText}"`);

    // accept_offer (buyer)
    const { data: orderId, error: accErr } = await buyer.rpc("accept_offer", {
      p_request_id: createdRequestId,
      p_offer_id: responseId,
    });
    if (accErr || !orderId) {
      throw new Error(`accept_offer failed: ${accErr?.message}`);
    }
    record("FLOW", "accept_offer creates order", true, `orderId=${orderId.slice(0, 8)}`);

    // get_order (buyer & supplier)
    const { data: buyerOrder } = await buyer.rpc("get_order", { p_request_id: createdRequestId });
    const boScan = deepScanForSecrets(buyerOrder, supplierSecrets, "buyer get_order");
    record("FLOW", "buyer get_order leak scan", boScan.passed, boScan.detail);

    const { data: supplierOrder } = await supplier.rpc("get_order", { p_request_id: createdRequestId });
    const soScan = deepScanForSecrets(supplierOrder, buyerSecrets, "supplier get_order");
    record("FLOW", "supplier get_order leak scan", soScan.passed, soScan.detail);

    // demo_pay (buyer)
    const { error: payErr } = await buyer.rpc("demo_pay", { p_order_id: orderId });
    record("FLOW", "demo_pay (buyer)", !payErr, payErr?.message ?? "paid_held");

    // hub_advance_order dropoff & collect (service client)
    const dropoffCode = supplierOrder?.[0]?.dropoff_code;
    const collectCode = buyerOrder?.[0]?.collect_code;

    const { error: dropErr } = await admin.rpc("hub_advance_order", {
      p_code: dropoffCode,
      p_kind: "dropoff",
    });
    record("FLOW", "hub_advance_order dropoff", !dropErr, dropErr?.message ?? "at_hub");

    const { error: colErr } = await admin.rpc("hub_advance_order", {
      p_code: collectCode,
      p_kind: "collect",
    });
    record("FLOW", "hub_advance_order collect", !colErr, colErr?.message ?? "collected");
  } finally {
    if (createdRequestId) {
      await admin.from("requests").delete().eq("id", createdRequestId);
    }
  }

  console.table(results);
  const failed = results.filter((r) => r.status === "FAIL");
  if (failed.length > 0) {
    console.error(`\n${failed.length} audit check(s) FAILED.`);
    process.exit(1);
  }
  console.log(`\nAll ${results.length} anonymity audit checks PASSED.`);
}

run().catch((err) => {
  console.error("Audit script crashed:", err);
  process.exit(1);
});
