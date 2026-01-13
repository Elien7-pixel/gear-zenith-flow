-- Fix 1: Prevent users from self-assigning admin role during signup
-- Drop the existing permissive policy
DROP POLICY IF EXISTS "Users can insert own role" ON public.user_roles;

-- Create restrictive policy that only allows content_creator role on self-signup
CREATE POLICY "Users can insert content_creator role only"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id AND role = 'content_creator');

-- Add policy for admins to manage all roles
CREATE POLICY "Admins can insert any role"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update roles"
ON public.user_roles FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete roles"
ON public.user_roles FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Fix 2: Create a secure view for account managers that hides email addresses
-- Drop the existing vulnerable policy
DROP POLICY IF EXISTS "Authenticated users can view account manager profiles" ON public.profiles;

-- Create a secure view that only exposes necessary fields for the dropdown
CREATE VIEW public.account_managers_public AS
SELECT p.id, p.user_id, p.full_name
FROM public.profiles p
INNER JOIN public.user_roles ur ON ur.user_id = p.user_id
WHERE ur.role = 'account_manager';

-- Grant SELECT on the view to authenticated users
GRANT SELECT ON public.account_managers_public TO authenticated;