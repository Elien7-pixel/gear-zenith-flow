-- Fix RLS on analytics views
-- These views use security_invoker=on, but the underlying base tables already have RLS.
-- The issue is that views themselves need SELECT policies when directly queried.
-- Since these are views (not tables), we cannot add RLS policies directly to them.
-- Instead, we need to recreate them with proper security settings.

-- Drop and recreate account_managers_public view with security_invoker
DROP VIEW IF EXISTS public.account_managers_public;
CREATE VIEW public.account_managers_public
WITH (security_invoker = true)
AS
SELECT 
  p.user_id,
  p.first_name,
  p.full_name
FROM public.profiles p
INNER JOIN public.user_roles ur ON ur.user_id = p.user_id
WHERE ur.role = 'account_manager'
ORDER BY COALESCE(p.first_name, p.full_name);

-- Grant select to authenticated users only (view will enforce RLS on underlying tables)
REVOKE ALL ON public.account_managers_public FROM anon;
GRANT SELECT ON public.account_managers_public TO authenticated;

-- Drop and recreate analytics_financials_monthly with security_invoker
DROP VIEW IF EXISTS public.analytics_financials_monthly;
CREATE VIEW public.analytics_financials_monthly
WITH (security_invoker = true)
AS
SELECT
  date_trunc('month', b.created_at) as month,
  COUNT(*) as booking_count,
  SUM(b.total_ex_vat) as revenue_ex_vat,
  SUM(b.total_inc_vat) as revenue_inc_vat,
  AVG(b.total_ex_vat) as avg_booking_value
FROM public.bookings b
WHERE b.status IN ('approved', 'confirmed', 'completed')
GROUP BY date_trunc('month', b.created_at)
ORDER BY month DESC;

-- Revoke from anon, only authenticated can access
REVOKE ALL ON public.analytics_financials_monthly FROM anon;
GRANT SELECT ON public.analytics_financials_monthly TO authenticated;

-- Drop and recreate analytics_gear_usage with security_invoker
DROP VIEW IF EXISTS public.analytics_gear_usage;
CREATE VIEW public.analytics_gear_usage
WITH (security_invoker = true)
AS
SELECT
  g.id as gear_id,
  g.name as gear_name,
  g.is_bundle,
  COUNT(bi.id) as usage_count,
  COUNT(CASE WHEN b.status = 'approved' THEN 1 END) as approved_usage,
  COUNT(CASE WHEN b.status = 'pending_approval' THEN 1 END) as pending_usage,
  COUNT(CASE WHEN b.status = 'needs_confirmation' THEN 1 END) as needs_date_usage,
  COUNT(CASE WHEN b.status = 'declined' THEN 1 END) as declined_usage,
  MAX(b.shoot_date) as last_used_date
FROM public.gear g
LEFT JOIN public.booking_items bi ON bi.gear_id = g.id
LEFT JOIN public.bookings b ON b.id = bi.booking_id
WHERE g.is_active = true
GROUP BY g.id, g.name, g.is_bundle
ORDER BY usage_count DESC;

-- Revoke from anon, only authenticated can access
REVOKE ALL ON public.analytics_gear_usage FROM anon;
GRANT SELECT ON public.analytics_gear_usage TO authenticated;

-- Drop and recreate analytics_staff_counts with security_invoker
DROP VIEW IF EXISTS public.analytics_staff_counts;
CREATE VIEW public.analytics_staff_counts
WITH (security_invoker = true)
AS
SELECT
  p.user_id,
  ur.role::text as role_type,
  COALESCE(p.first_name, p.full_name, 'Unknown') as display_name,
  COUNT(DISTINCT b.id) as total_bookings,
  COUNT(DISTINCT CASE WHEN b.status = 'approved' OR b.status = 'confirmed' OR b.status = 'completed' THEN b.id END) as approved_count,
  COUNT(DISTINCT CASE WHEN b.status = 'pending_approval' THEN b.id END) as pending_count,
  COUNT(DISTINCT CASE WHEN b.status = 'needs_confirmation' THEN b.id END) as needs_date_count,
  COUNT(DISTINCT CASE WHEN b.status = 'declined' THEN b.id END) as declined_count
FROM public.profiles p
INNER JOIN public.user_roles ur ON ur.user_id = p.user_id
LEFT JOIN public.bookings b ON 
  (ur.role = 'account_manager' AND b.account_manager_id = p.user_id)
  OR (ur.role = 'content_creator' AND b.creator_id = p.user_id)
WHERE ur.role IN ('account_manager', 'content_creator')
GROUP BY p.user_id, ur.role, p.first_name, p.full_name
ORDER BY total_bookings DESC;

-- Revoke from anon, only authenticated can access
REVOKE ALL ON public.analytics_staff_counts FROM anon;
GRANT SELECT ON public.analytics_staff_counts TO authenticated;