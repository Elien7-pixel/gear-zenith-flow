-- Recreate the view to include first_name for better display fallback
DROP VIEW IF EXISTS public.account_managers_public;

CREATE VIEW public.account_managers_public 
WITH (security_invoker = true)
AS
SELECT 
  p.id,
  p.user_id,
  p.full_name,
  p.first_name
FROM profiles p
JOIN user_roles ur ON p.user_id = ur.user_id
WHERE ur.role = 'account_manager'::app_role
ORDER BY p.first_name ASC NULLS LAST, p.full_name ASC;

-- Grant select to authenticated users
GRANT SELECT ON public.account_managers_public TO authenticated;