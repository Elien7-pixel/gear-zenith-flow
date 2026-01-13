-- Fix linter: ensure directory view runs with invoker rights
ALTER VIEW public.account_managers_public
  SET (security_invoker = true);

-- Ensure authenticated can still read
GRANT SELECT ON public.account_managers_public TO authenticated;
