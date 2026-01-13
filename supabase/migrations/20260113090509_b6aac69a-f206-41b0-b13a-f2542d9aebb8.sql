-- Fix SECURITY DEFINER view by recreating with SECURITY INVOKER
DROP VIEW IF EXISTS public.account_managers_public;

CREATE VIEW public.account_managers_public 
WITH (security_invoker = true)
AS
SELECT 
  p.id,
  p.user_id,
  p.full_name
FROM public.profiles p
INNER JOIN public.user_roles ur ON p.user_id = ur.user_id
WHERE ur.role = 'account_manager';

COMMENT ON VIEW public.account_managers_public IS 'Secure view exposing only id, user_id, and full_name of account managers. Email addresses are never exposed through this view. Uses SECURITY INVOKER to respect caller permissions.';