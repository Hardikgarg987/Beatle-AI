-- Apply only to Beatle's three tables in the intended Supabase project.
-- Use service_role exclusively on the private backend. Keep end users out.
BEGIN;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sessions, public.rounds, public.feedback FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.sessions TO service_role;
GRANT SELECT, INSERT ON public.rounds, public.feedback TO service_role;
COMMIT;
