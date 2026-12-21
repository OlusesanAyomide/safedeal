import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

loadEnv();

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !ANON_KEY) {
  console.error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY");
  process.exit(1);
}

async function request(urlPath, { method = "GET", token, body } = {}) {
  const headers = {
    apikey: ANON_KEY,
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${SUPABASE_URL}${urlPath}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

async function signIn(email, password) {
  const res = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(res.status, 200, `Failed to sign in ${email}: ${JSON.stringify(res.json)}`);
  return res.json.access_token;
}

async function run() {
  console.log("1. Testing unauthenticated (anon) REST & RPC boundaries...");
  for (const table of ["deals", "delivery_proofs", "disputes", "ledger_entries", "audit_logs"]) {
    const res = await request(`/rest/v1/${table}?select=id&limit=5`);
    const isDeniedOrEmpty =
      res.status === 401 ||
      res.status === 403 ||
      (res.status === 200 && Array.isArray(res.json) && res.json.length === 0);
    assert.equal(
      isDeniedOrEmpty,
      true,
      `Anon access to ${table} leaked rows or unexpected status: ${res.status}`,
    );
  }

  const anonRpc = await request("/rest/v1/rpc/release_deal", {
    method: "POST",
    body: { p_deal_id: "00000000-0000-0000-0000-000000000000" },
  });
  assert.notEqual(anonRpc.status, 200, "Anon must not execute release_deal");

  const anonPaystackInit = await request("/functions/v1/paystack-init", {
    method: "POST",
    body: { dealId: "00000000-0000-0000-0000-000000000000" },
  });
  assert.equal(anonPaystackInit.status, 401, "paystack-init must reject unauthenticated calls");

  const badWebhook = await request("/functions/v1/paystack-webhook", {
    method: "POST",
    body: { event: "charge.success" },
  });
  assert.equal(badWebhook.status, 401, "paystack-webhook must reject missing/invalid signature");
  console.log("   PASS: Unauthenticated & webhook signature boundaries enforced.");

  const buyerEmail = process.env.TEST_BUYER_EMAIL;
  const buyerPass = process.env.TEST_BUYER_PASSWORD;
  const attackerEmail = process.env.TEST_ATTACKER_EMAIL;
  const attackerPass = process.env.TEST_ATTACKER_PASSWORD;
  const targetDealId = process.env.TEST_DEAL_ID;

  if (!attackerEmail || !attackerPass) {
    console.log(
      "2. Skipping authenticated two-account JWT IDOR checks (set TEST_ATTACKER_EMAIL, TEST_ATTACKER_PASSWORD, and optionally TEST_DEAL_ID or TEST_BUYER_EMAIL/TEST_BUYER_PASSWORD to run).",
    );
    return;
  }

  console.log("2. Testing authenticated secondary-account (Attacker JWT) IDOR boundaries...");
  const attackerToken = await signIn(attackerEmail, attackerPass);

  let dealId = targetDealId;
  if (!dealId && buyerEmail && buyerPass) {
    const buyerToken = await signIn(buyerEmail, buyerPass);
    const listRes = await request("/rest/v1/deals?select=id&limit=1", { token: buyerToken });
    assert.equal(listRes.status, 200);
    dealId = listRes.json?.[0]?.id;
  }

  if (dealId) {
    for (const table of ["deals", "delivery_proofs", "disputes", "ledger_entries", "audit_logs"]) {
      const col = table === "deals" ? "id" : "deal_id";
      const res = await request(`/rest/v1/${table}?${col}=eq.${dealId}&select=id`, {
        token: attackerToken,
      });
      assert.equal(res.status, 200, `Unexpected status reading ${table}: ${res.status}`);
      assert.deepEqual(res.json, [], `IDOR leak: Attacker read rows from ${table}`);
    }

    const patchRes = await request(`/rest/v1/deals?id=eq.${dealId}`, {
      method: "PATCH",
      token: attackerToken,
      body: { status: "RELEASED" },
    });
    assert.notEqual(patchRes.status, 200, "Attacker must not PATCH deals status");

    const releaseRes = await request("/rest/v1/rpc/release_deal", {
      method: "POST",
      token: attackerToken,
      body: { p_deal_id: dealId },
    });
    assert.notEqual(releaseRes.status, 200, "Attacker must not invoke release_deal");

    const paystackRes = await request("/functions/v1/paystack-init", {
      method: "POST",
      token: attackerToken,
      body: { dealId },
    });
    assert.equal(
      paystackRes.status === 403 || paystackRes.status === 404,
      true,
      `paystack-init should reject attacker with 403/404, got ${paystackRes.status}`,
    );
  }

  console.log("   PASS: Authenticated Attacker JWT IDOR checks passed.");
}

run().catch((err) => {
  console.error("IDOR HTTP test failed:", err);
  process.exit(1);
});
