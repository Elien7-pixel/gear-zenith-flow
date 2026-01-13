-- Recreate Account Managers public view to be deterministic and safe
-- Purpose: expose ONLY minimal non-PII fields (user_id, first_name, full_name)
-- and allow authenticated users to read it even if they cannot read from profiles directly.

DROP VIEW IF EXISTS public.account_managers_public;

CREATE VIEW public.account_managers_public AS
SELECT
  p.user_id,
  p.first_name,
  p.full_name
FROM public.profiles p
JOIN public.user_roles ur
  ON ur.user_id = p.user_id
WHERE ur.role = 'account_manager'::public.app_role
ORDER BY COALESCE(p.first_name, p.full_name) ASC NULLS LAST;

GRANT SELECT ON public.account_managers_public TO authenticated;
REVOKE ALL ON public.account_managers_public FROM anon;