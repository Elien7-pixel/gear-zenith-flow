-- Update RLS policy to allow self-assignment of content_creator OR account_manager (not admin)
DROP POLICY IF EXISTS "Users can insert content_creator role only" ON public.user_roles;

CREATE POLICY "Users can self-assign allowed roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id 
  AND role IN ('content_creator'::app_role, 'account_manager'::app_role)
);