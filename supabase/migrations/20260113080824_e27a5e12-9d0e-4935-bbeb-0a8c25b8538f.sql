-- Allow authenticated users to view account_manager roles (needed for booking form dropdown)
CREATE POLICY "Authenticated users can view account manager roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (role = 'account_manager');

-- Allow Content Creators to view Account Manager profiles (for dropdown)
CREATE POLICY "Authenticated users can view account manager profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_roles.user_id = profiles.user_id 
    AND user_roles.role = 'account_manager'
  )
);