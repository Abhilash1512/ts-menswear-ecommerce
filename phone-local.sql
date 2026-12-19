CREATE TABLE IF NOT EXISTS public.phone_login_receipts (
  receipt_hash text PRIMARY KEY,
  consumed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.phone_login_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.phone_login_receipts FROM PUBLIC, anon, authenticated;
GRANT INSERT ON public.phone_login_receipts TO service_role;
