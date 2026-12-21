# SafeDeal Security Architecture & Threat Model

> **Simulation Disclaimer:** SafeDeal demonstrates an escrow-style P2P transaction workflow and double-entry ledger using **Paystack Test Mode**. Real-money custody and disbursement require separate regulatory and payment-provider licensing.

---

## 1. Security Boundaries

1. **Zero Secret Keys in Mobile/Web Client**
   - `PAYSTACK_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` live exclusively in Supabase Edge Functions (`supabase/functions/`).
   - Client `.env` holds only `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_APP_URL`.

2. **No Direct Client Financial Mutations**
   - Direct `UPDATE` privileges on `deals`, `delivery_proofs`, `disputes`, `ledger_entries`, and `audit_logs` are revoked from `authenticated` ([007_authenticated_table_grants.sql](supabase/migrations/007_authenticated_table_grants.sql)).
   - All state transitions (`submit_deal`, `accept_deal`, `fund_deal_from_webhook`, `submit_delivery_proof`, `release_deal`, `raise_dispute`, `resolve_dispute`, `cancel_deal`, `expire_deal`, `complete_refund`) run inside `SECURITY DEFINER` PostgreSQL RPCs with `SELECT ... FOR UPDATE` row locks, `auth.uid()` role checks, and `SET search_path = public, extensions`.

3. **Append-Only Double-Entry Ledger in Integer Kobo (`BIGINT`)**
   - All monetary values are stored in Postgres `BIGINT` (`amount_kobo >= 100000`, min ₦1,000.00) and parsed on the client without floating-point arithmetic drift ([src/lib/currency.ts](src/lib/currency.ts)).
   - `ledger_entries` records balanced `DEBIT`/`CREDIT` pairs; reversals use compensating entries (`BUYER_REFUND`), never `UPDATE` or `DELETE`.

4. **Two-Layer Server-Side Paystack Verification**
   - **Layer 1:** [paystack-webhook](supabase/functions/paystack-webhook/index.ts) reads the raw request body (`await req.text()`) and verifies `x-paystack-signature` (HMAC-SHA512) using constant-time comparison.
   - **Layer 2:** Cross-checks `GET https://api.paystack.co/transaction/verify/:reference`, asserting `status === "success"`, `currency === "NGN"`, exact `amount`, and `metadata.deal_id`.
   - `UNIQUE(provider_reference)` on `deals` and idempotency checks inside `fund_deal_from_webhook` prevent replay/double-crediting.

5. **Row-Level Security & Private Storage**
   - `deals`, `delivery_proofs`, `disputes`, `ledger_entries`, and `audit_logs` enforce participant-only `SELECT` RLS (`buyer_id = auth.uid() OR seller_id = auth.uid() OR is_mediator(auth.uid())`).
   - Delivery proof photos are stored in the private `delivery-proofs` Storage bucket ([006_storage_bucket_and_rls.sql](supabase/migrations/006_storage_bucket_and_rls.sql)) under `<deal_id>/...` and accessed only via short-lived signed URLs.

6. **Session Token Storage**
   - Native iOS/Android persists Supabase Auth JWTs in `expo-secure-store` (Keychain/Keystore); Expo Web uses a guarded `window.localStorage` adapter ([src/lib/supabase.ts](src/lib/supabase.ts)).

---

## 2. Threat Model & Verification Evidence

| Threat / Vector | Control | Automated Verification |
| :--- | :--- | :--- |
| **Payment spoofing** | Raw-body HMAC-SHA512 + Paystack `/transaction/verify` | [paystack-webhook/index.test.ts](supabase/functions/paystack-webhook/index.test.ts) + `scripts/test-idor-http.mjs` |
| **Direct client state tampering** | `REVOKE UPDATE` + row-locked `SECURITY DEFINER` RPCs | [001_milestone1_verification.sql](supabase/tests/001_milestone1_verification.sql) (Test 3, Test 4) |
| **Concurrent / duplicate release & webhook replay** | `SELECT ... FOR UPDATE` + `UNIQUE(provider_reference)` | [001_milestone1_verification.sql](supabase/tests/001_milestone1_verification.sql) (Test 6, Test 7) |
| **IDOR / unauthorized access** | Participant RLS + private Storage RLS + `service_role`-only webhook RPC | [002_idor_and_authz_suite.sql](supabase/tests/002_idor_and_authz_suite.sql) + [scripts/test-idor-http.mjs](scripts/test-idor-http.mjs) |
| **Invite token replay** | Single-use SHA-256 hashed token cleared on `accept_deal` | [001_milestone1_verification.sql](supabase/tests/001_milestone1_verification.sql) (Test 2) |
| **Floating-point rounding drift** | Integer kobo (`BIGINT` + `Math.round(parsed * 100)`) | [src/lib/__tests__/lib.test.ts](src/lib/__tests__/lib.test.ts) |
| **Unauthorized Mediator resolution** | `is_mediator(auth.uid())` check inside `resolve_dispute` & `complete_refund` | [001_milestone1_verification.sql](supabase/tests/001_milestone1_verification.sql) (Test 8) + [002_idor_and_authz_suite.sql](supabase/tests/002_idor_and_authz_suite.sql) (IDOR 8) |

---

## 3. Running Security & Verification Suites

```bash
# 1. Client unit tests (currency, validation, invite links, error normalization)
npx tsc --ignoreConfig --ignoreDeprecations 6.0 --strict --module commonjs --moduleResolution node --esModuleInterop --target es2022 --skipLibCheck --rootDir src --outDir .tmp-test src/lib/__tests__/lib.test.ts
node --test .tmp-test/lib/__tests__/lib.test.js

# 2. Edge Function checks & signature tests
deno check --config supabase/functions/paystack-init/deno.json supabase/functions/paystack-init/index.ts
deno test --config supabase/functions/paystack-webhook/deno.json --allow-env supabase/functions/paystack-webhook/index.test.ts

# 3. Live HTTP/REST/Edge Function IDOR & boundary checks
node scripts/test-idor-http.mjs

# 4. Local Postgres SQL verification & IDOR suites (requires local Supabase)
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -v ON_ERROR_STOP=1 -f supabase/tests/001_milestone1_verification.sql
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -v ON_ERROR_STOP=1 -f supabase/tests/002_idor_and_authz_suite.sql
```
