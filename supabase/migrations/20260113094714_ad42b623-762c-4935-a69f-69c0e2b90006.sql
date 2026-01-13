-- Fix linter warnings: remove always-true RLS checks for INSERT/UPDATE.

-- email_events: restrict insert/update to service role JWT
DROP POLICY IF EXISTS "Service role can insert email events" ON public.email_events;
CREATE POLICY "Service role can insert email events"
ON public.email_events
FOR INSERT
TO authenticated
WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Service role can update email events" ON public.email_events;
CREATE POLICY "Service role can update email events"
ON public.email_events
FOR UPDATE
TO authenticated
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- notifications: at minimum require an authenticated JWT (prevents anon inserts)
DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users can insert notifications"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);