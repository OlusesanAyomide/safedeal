-- SafeDeal Migration 011: Allow Buyer to generate a fresh single-use invite link
-- anytime while the deal is in PENDING_SELLER_ACCEPTANCE.

CREATE OR REPLACE FUNCTION public.regenerate_deal_invite(p_deal_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_deal deals;
  v_raw_token TEXT;
  v_token_hash TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_deal FROM deals WHERE id = p_deal_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deal not found';
  END IF;
  IF v_deal.buyer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the buyer can generate an invite link';
  END IF;
  IF v_deal.status <> 'PENDING_SELLER_ACCEPTANCE' OR v_deal.seller_id IS NOT NULL THEN
    RAISE EXCEPTION 'Invite links can only be generated before the seller accepts';
  END IF;

  v_raw_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  UPDATE deals
  SET invite_token_hash = v_token_hash,
      invite_expires_at = now() + interval '7 days',
      updated_at = now()
  WHERE id = p_deal_id
  RETURNING * INTO v_deal;

  INSERT INTO audit_logs (deal_id, actor_id, action, from_status, to_status)
  VALUES (
    p_deal_id,
    auth.uid(),
    'REGENERATE_INVITE',
    'PENDING_SELLER_ACCEPTANCE',
    'PENDING_SELLER_ACCEPTANCE'
  );

  RETURN jsonb_build_object(
    'deal_id', v_deal.id,
    'status', v_deal.status,
    'invite_token', v_raw_token,
    'invite_expires_at', v_deal.invite_expires_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.regenerate_deal_invite(UUID) TO authenticated;
