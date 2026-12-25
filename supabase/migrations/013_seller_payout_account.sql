-- SafeDeal Migration 013: Simulated Seller Payout Bank Account on profiles
-- Stores non-financial seller payout destination metadata (Bank, 10-digit NUBAN, Account Name).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS payout_bank_name TEXT,
  ADD COLUMN IF NOT EXISTS payout_account_number TEXT,
  ADD COLUMN IF NOT EXISTS payout_account_name TEXT;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_payout_account_number_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_payout_account_number_check
  CHECK (payout_account_number IS NULL OR payout_account_number ~ '^[0-9]{10}$');

GRANT UPDATE (payout_bank_name, payout_account_number, payout_account_name)
  ON public.profiles TO authenticated;
