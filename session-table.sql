CREATE TABLE IF NOT EXISTS public.customer_sessions (sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL);
CREATE INDEX IF NOT EXISTS customer_sessions_expire_idx ON public.customer_sessions(expire);
ALTER TABLE public.customer_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_sessions FROM PUBLIC, anon, authenticated;
