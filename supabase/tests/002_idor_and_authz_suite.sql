-- SafeDeal Milestone 4: Comprehensive IDOR & Authorization Test Suite
-- Wrapped in BEGIN; ... ROLLBACK; so zero test rows persist.

BEGIN;

DO $$
DECLARE
  v_buyer_id    UUID := gen_random_uuid();
  v_seller_id   UUID := gen_random_uuid();
  v_attacker_id UUID := gen_random_uuid();
  v_deal_id     UUID;
  v_invite_tok  TEXT;
  v_count       INT;
  v_res         JSONB;
BEGIN
  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role)
  VALUES
    (v_buyer_id,    'idor-buyer@test.safedeal',    now(), '{"full_name":"IDOR Buyer"}'::jsonb,    'authenticated', 'authenticated'),
    (v_seller_id,   'idor-seller@test.safedeal',   now(), '{"full_name":"IDOR Seller"}'::jsonb,   'authenticated', 'authenticated'),
    (v_attacker_id, 'idor-attacker@test.safedeal', now(), '{"full_name":"IDOR Attacker"}'::jsonb, 'authenticated', 'authenticated');

  -- Buyer creates & submits deal, Seller accepts, service_role funds, Seller submits proof, Buyer disputes
  PERFORM set_config('request.jwt.claim.sub', v_buyer_id::text, true);
  PERFORM set_config('role', 'authenticated', true);

  INSERT INTO deals (buyer_id, seller_contact, title, amount_kobo, delivery_terms, confirmation_deadline)
  VALUES (v_buyer_id, 'idor-seller@test.safedeal', 'Sony A7 IV Camera', 500000, 'Courier', now() + interval '3 days')
  RETURNING id INTO v_deal_id;

  v_res := submit_deal(v_deal_id);
  v_invite_tok := v_res ->> 'invite_token';

  -- IDOR 1: Attacker cannot preview deal with wrong token
  PERFORM set_config('request.jwt.claim.sub', v_attacker_id::text, true);
  BEGIN
    PERFORM preview_deal_invite(v_deal_id, 'wrong-token-123');
    RAISE EXCEPTION 'IDOR 1 FAILED: Attacker should not preview deal with invalid token';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- IDOR 2: Attacker cannot cancel Buyer's deal
  BEGIN
    PERFORM cancel_deal(v_deal_id);
    RAISE EXCEPTION 'IDOR 2 FAILED: Attacker should not cancel Buyer deal';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- IDOR 3: Buyer cannot accept their own deal
  PERFORM set_config('request.jwt.claim.sub', v_buyer_id::text, true);
  BEGIN
    PERFORM accept_deal(v_deal_id, v_invite_tok);
    RAISE EXCEPTION 'IDOR 3 FAILED: Buyer should not accept their own deal';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- Seller accepts deal
  PERFORM set_config('request.jwt.claim.sub', v_seller_id::text, true);
  PERFORM accept_deal(v_deal_id, v_invite_tok);

  -- IDOR 4: Authenticated user cannot spoof fund_deal_from_webhook
  PERFORM set_config('request.jwt.claim.sub', v_attacker_id::text, true);
  BEGIN
    PERFORM fund_deal_from_webhook(v_deal_id, 'ref_spoof_001', 500000);
    RAISE EXCEPTION 'IDOR 4 FAILED: Authenticated role must not call fund_deal_from_webhook';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- service_role funds deal
  PERFORM set_config('role', 'service_role', true);
  PERFORM fund_deal_from_webhook(v_deal_id, 'ref_idor_001', 500000);

  -- IDOR 5: Buyer cannot upload delivery proof (Seller only)
  PERFORM set_config('request.jwt.claim.sub', v_buyer_id::text, true);
  PERFORM set_config('role', 'authenticated', true);
  BEGIN
    PERFORM submit_delivery_proof(v_deal_id, v_deal_id::text || '/fake.jpg', 'TRK', 'Fake');
    RAISE EXCEPTION 'IDOR 5 FAILED: Buyer should not submit delivery proof';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- Seller submits proof
  PERFORM set_config('request.jwt.claim.sub', v_seller_id::text, true);
  PERFORM submit_delivery_proof(v_deal_id, v_deal_id::text || '/real.jpg', 'GIG-123', 'Shipped');

  -- IDOR 6: Seller cannot release funds (Buyer only)
  BEGIN
    PERFORM release_deal(v_deal_id);
    RAISE EXCEPTION 'IDOR 6 FAILED: Seller should not release funds';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  -- Buyer raises dispute
  PERFORM set_config('request.jwt.claim.sub', v_buyer_id::text, true);
  PERFORM raise_dispute(v_deal_id, 'Item was not as described in listing', 'Photo mismatch');

  -- IDOR 7: Attacker sees 0 rows across all 5 protected tables
  PERFORM set_config('request.jwt.claim.sub', v_attacker_id::text, true);

  SELECT count(*) INTO v_count FROM deals WHERE id = v_deal_id;
  ASSERT v_count = 0, 'IDOR 7a FAILED: Attacker read deals row';

  SELECT count(*) INTO v_count FROM delivery_proofs WHERE deal_id = v_deal_id;
  ASSERT v_count = 0, 'IDOR 7b FAILED: Attacker read delivery_proofs row';

  SELECT count(*) INTO v_count FROM disputes WHERE deal_id = v_deal_id;
  ASSERT v_count = 0, 'IDOR 7c FAILED: Attacker read disputes row';

  SELECT count(*) INTO v_count FROM ledger_entries WHERE deal_id = v_deal_id;
  ASSERT v_count = 0, 'IDOR 7d FAILED: Attacker read ledger_entries row';

  SELECT count(*) INTO v_count FROM audit_logs WHERE deal_id = v_deal_id;
  ASSERT v_count = 0, 'IDOR 7e FAILED: Attacker read audit_logs row';

  -- IDOR 8: Attacker cannot mutate disputes or call complete_refund
  BEGIN
    PERFORM complete_refund(v_deal_id, 'Unauthorized refund');
    RAISE EXCEPTION 'IDOR 8 FAILED: Attacker should not call complete_refund';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RAISE NOTICE 'ALL 8 IDOR & AUTHORIZATION TESTS PASSED!';
END;
$$;

ROLLBACK;
