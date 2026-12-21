-- SafeDeal Migration 010: Allow Buyer to release funds from FUNDED (without proof) or PROOF_SUBMITTED
-- Preserves atomic row lock, buyer-only auth check, and double-entry ledger invariants.

CREATE OR REPLACE FUNCTION public.release_deal(p_deal_id UUID)
RETURNS deals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deal deals;
  v_prev_status TEXT;
  v_tx_group UUID := gen_random_uuid();
BEGIN
  SELECT * INTO v_deal FROM deals WHERE id = p_deal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deal not found'; END IF;
  IF v_deal.buyer_id <> auth.uid() THEN RAISE EXCEPTION 'Only the buyer can release funds'; END IF;

  IF v_deal.status NOT IN ('FUNDED', 'PROOF_SUBMITTED') THEN
    RAISE EXCEPTION 'Cannot release deal from state %', v_deal.status;
  END IF;

  v_prev_status := v_deal.status;

  UPDATE deals
  SET status = 'RELEASED', updated_at = now()
  WHERE id = p_deal_id
  RETURNING * INTO v_deal;

  INSERT INTO ledger_entries (
    deal_id, transaction_group_id, account, direction, amount_kobo, description
  ) VALUES
    (p_deal_id, v_tx_group, 'ESCROW_POOL', 'DEBIT', v_deal.amount_kobo, 'Escrow pool released'),
    (p_deal_id, v_tx_group, 'SELLER_PAYOUT', 'CREDIT', v_deal.amount_kobo, 'Seller payout credited');

  INSERT INTO audit_logs (deal_id, actor_id, action, from_status, to_status, metadata)
  VALUES (
    p_deal_id,
    auth.uid(),
    'RELEASE_DEAL',
    v_prev_status,
    'RELEASED',
    jsonb_build_object('released_without_proof', v_prev_status = 'FUNDED')
  );

  RETURN v_deal;
END;
$$;
