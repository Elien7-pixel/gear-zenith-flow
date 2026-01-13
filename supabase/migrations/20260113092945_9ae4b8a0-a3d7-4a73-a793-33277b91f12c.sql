-- Replace Account Managers public view with SECURITY INVOKER variant and harden profiles.email exposure.

DROP VIEW IF EXISTS public.account_managers_public;

DROP POLICY IF EXISTS "Authenticated can view account manager directory" ON public.profiles;

CREATE POLICY "Authenticated can view account manager directory"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.has_role(profiles.user_id, 'account_manager'::public.app_role));

-- Prevent email exposure from client queries by revoking column privilege.
REVOKE SELECT (email) ON public.profiles FROM authenticated;
REVOKE SELECT (email) ON public.profiles FROM anon;

CREATE VIEW public.account_managers_public
WITH (security_invoker = true)
AS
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