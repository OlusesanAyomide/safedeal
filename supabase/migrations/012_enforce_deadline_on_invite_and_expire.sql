-- SafeDeal Migration 012: Enforce confirmation_deadline on invite generation,
-- preview, acceptance, and expiration across PENDING_SELLER_ACCEPTANCE & PENDING_PAYMENT.

-- 1. submit_deal(): cap invite_expires_at at confirmation_deadline
CREATE OR REPLACE FUNCTION public.submit_deal(p_deal_id UUID)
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
  SELECT * INTO v_deal FROM deals WHERE id = p_deal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deal not found'; END IF;
  IF v_deal.buyer_id <> auth.uid() THEN RAISE EXCEPTION 'Only the buyer can submit this deal'; END IF;
  IF v_deal.status <> 'DRAFT' THEN RAISE EXCEPTION 'Deal must be in DRAFT state'; END IF;
  IF v_deal.confirmation_deadline <= now() THEN
    RAISE EXCEPTION 'Deal deadline has expired';
  END IF;

  v_raw_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  UPDATE deals
  SET status = 'PENDING_SELLER_ACCEPTANCE',
      invite_token_hash = v_token_hash,
      invite_expires_at = LEAST(now() + interval '7 days', v_deal.confirmation_deadline),
      updated_at = now()
  WHERE id = p_deal_id
  RETURNING * INTO v_deal;

  INSERT INTO audit_logs (deal_id, actor_id, action, from_status, to_status)
  VALUES (p_deal_id, auth.uid(), 'SUBMIT_DEAL', 'DRAFT', 'PENDING_SELLER_ACCEPTANCE');

  RETURN jsonb_build_object(
    'deal_id', v_deal.id,
    'status', v_deal.status,
    'invite_token', v_raw_token,
    'invite_expires_at', v_deal.invite_expires_at
  );
END;
$$;

-- 2. regenerate_deal_invite(): block expired deals and cap invite_expires_at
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
  IF v_deal.confirmation_deadline <= now() THEN
    RAISE EXCEPTION 'Deal deadline has expired';
  END IF;

  v_raw_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  UPDATE deals
  SET invite_token_hash = v_token_hash,
      invite_expires_at = LEAST(now() + interval '7 days', v_deal.confirmation_deadline),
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

-- 3. preview_deal_invite(): reject if confirmation_deadline has passed
CREATE OR REPLACE FUNCTION public.preview_deal_invite(
  p_deal_id UUID,
  p_invite_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_deal RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_invite_token IS NULL OR length(trim(p_invite_token)) = 0 THEN
    RAISE EXCEPTION 'Invite token is required';
  END IF;

  SELECT
    d.id,
    d.title,
    d.description,
    d.amount_kobo,
    d.currency,
    d.delivery_terms,
    d.confirmation_deadline,
    d.status,
    d.invite_token_hash,
    d.invite_expires_at,
    p.full_name AS buyer_name
  INTO v_deal
  FROM deals d
  JOIN profiles p ON p.id = d.buyer_id
  WHERE d.id = p_deal_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deal not found';
  END IF;

  IF v_deal.confirmation_deadline <= now() THEN
    RAISE EXCEPTION 'Deal deadline has expired';
  END IF;

  IF v_deal.status <> 'PENDING_SELLER_ACCEPTANCE'
     OR v_deal.invite_token_hash IS NULL
     OR v_deal.invite_expires_at IS NULL
     OR v_deal.invite_expires_at < now()
     OR encode(digest(p_invite_token, 'sha256'), 'hex') <> v_deal.invite_token_hash THEN
    RAISE EXCEPTION 'Invite link is invalid or has expired';
  END IF;

  RETURN jsonb_build_object(
    'id', v_deal.id,
    'title', v_deal.title,
    'description', v_deal.description,
    'amount_kobo', v_deal.amount_kobo,
    'currency', v_deal.currency,
    'delivery_terms', v_deal.delivery_terms,
    'confirmation_deadline', v_deal.confirmation_deadline,
    'status', v_deal.status,
    'buyer_name', v_deal.buyer_name
  );
END;
$$;

-- 4. accept_deal(): reject if confirmation_deadline has passed
CREATE OR REPLACE FUNCTION public.accept_deal(
  p_deal_id UUID,
  p_invite_token TEXT DEFAULT NULL
)
RETURNS deals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_deal deals;
  v_caller_id UUID := auth.uid();
  v_verified_email TEXT;
  v_verified_phone TEXT;
  v_norm_target TEXT;
  v_has_valid_token BOOLEAN := FALSE;
  v_has_verified_contact BOOLEAN := FALSE;
BEGIN
  IF v_caller_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;

  SELECT * INTO v_deal FROM deals WHERE id = p_deal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deal not found'; END IF;
  IF v_deal.buyer_id = v_caller_id THEN RAISE EXCEPTION 'Buyer cannot accept their own deal'; END IF;
  IF v_deal.status <> 'PENDING_SELLER_ACCEPTANCE' THEN
    RAISE EXCEPTION 'Deal is not awaiting seller acceptance';
  END IF;
  IF v_deal.confirmation_deadline <= now() THEN
    RAISE EXCEPTION 'Deal deadline has expired';
  END IF;
  IF v_deal.seller_id IS NOT NULL AND v_deal.seller_id <> v_caller_id THEN
    RAISE EXCEPTION 'Deal is assigned to another seller';
  END IF;

  IF p_invite_token IS NOT NULL AND v_deal.invite_token_hash IS NOT NULL THEN
    IF v_deal.invite_expires_at IS NOT NULL AND v_deal.invite_expires_at >= now() THEN
      IF encode(digest(p_invite_token, 'sha256'), 'hex') = v_deal.invite_token_hash THEN
        v_has_valid_token := TRUE;
      END IF;
    END IF;
  END IF;

  SELECT
    CASE WHEN email_confirmed_at IS NOT NULL THEN public.normalize_contact(email::TEXT) ELSE NULL END,
    CASE WHEN phone_confirmed_at IS NOT NULL THEN public.normalize_contact(phone::TEXT) ELSE NULL END
  INTO v_verified_email, v_verified_phone
  FROM auth.users
  WHERE id = v_caller_id;

  v_norm_target := public.normalize_contact(v_deal.seller_contact::TEXT);

  IF (v_verified_email IS NOT NULL AND v_verified_email = v_norm_target)
     OR (v_verified_phone IS NOT NULL AND v_verified_phone = v_norm_target) THEN
    v_has_verified_contact := TRUE;
  END IF;

  IF NOT v_has_valid_token AND NOT v_has_verified_contact THEN
    RAISE EXCEPTION 'Acceptance denied: valid invite token or verified matching contact required';
  END IF;

  UPDATE deals
  SET seller_id = v_caller_id,
      status = 'PENDING_PAYMENT',
      invite_token_hash = NULL,
      invite_expires_at = NULL,
      updated_at = now()
  WHERE id = p_deal_id
  RETURNING * INTO v_deal;

  INSERT INTO audit_logs (deal_id, actor_id, action, from_status, to_status, metadata)
  VALUES (
    p_deal_id,
    v_caller_id,
    'ACCEPT_DEAL',
    'PENDING_SELLER_ACCEPTANCE',
    'PENDING_PAYMENT',
    jsonb_build_object(
      'accepted_via',
      CASE WHEN v_has_valid_token THEN 'invite_token' ELSE 'verified_contact' END
    )
  );

  RETURN v_deal;
END;
$$;

-- 5. expire_deal(): allow expiring PENDING_SELLER_ACCEPTANCE or PENDING_PAYMENT
CREATE OR REPLACE FUNCTION public.expire_deal(p_deal_id UUID)
RETURNS deals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deal deals;
  v_prev_status TEXT;
  v_caller_id UUID := auth.uid();
BEGIN
  SELECT * INTO v_deal FROM deals WHERE id = p_deal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deal not found'; END IF;

  IF v_deal.status NOT IN ('PENDING_SELLER_ACCEPTANCE', 'PENDING_PAYMENT') THEN
    RAISE EXCEPTION 'Only unaccepted or unpaid deals can expire (current: %)', v_deal.status;
  END IF;

  IF v_deal.confirmation_deadline >= now() THEN
    RAISE EXCEPTION 'Deal deadline has not passed yet';
  END IF;

  IF v_caller_id IS NOT NULL
     AND v_caller_id <> v_deal.buyer_id
     AND v_caller_id <> v_deal.seller_id
     AND NOT is_mediator(v_caller_id) THEN
    RAISE EXCEPTION 'Unauthorized to expire this deal';
  END IF;

  v_prev_status := v_deal.status;

  UPDATE deals
  SET status = 'EXPIRED',
      invite_token_hash = NULL,
      invite_expires_at = NULL,
      updated_at = now()
  WHERE id = p_deal_id
  RETURNING * INTO v_deal;

  INSERT INTO audit_logs (deal_id, actor_id, action, from_status, to_status)
  VALUES (p_deal_id, v_caller_id, 'EXPIRE_DEAL', v_prev_status, 'EXPIRED');

  RETURN v_deal;
END;
$$;
