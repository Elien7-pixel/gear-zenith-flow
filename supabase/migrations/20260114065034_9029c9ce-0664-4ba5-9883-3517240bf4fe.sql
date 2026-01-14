-- Drop and recreate views with security_invoker=on to fix security warnings
DROP VIEW IF EXISTS public.analytics_staff_counts;
DROP VIEW IF EXISTS public.analytics_gear_usage;
DROP VIEW IF EXISTS public.analytics_financials_monthly;

-- Recreate analytics view for staff counts with security_invoker
CREATE VIEW public.analytics_staff_counts 
WITH (security_invoker=on) AS
SELECT 
  COALESCE(am.user_id, b.account_manager_id) as user_id,
  'account_manager'::text as role_type,
  COALESCE(p.first_name, p.full_name, 'Unknown') as display_name,
  COUNT(*)::bigint as total_bookings,
  COUNT(*) FILTER (WHERE b.status IN ('approved', 'confirmed', 'completed'))::bigint as approved_count,
  COUNT(*) FILTER (WHERE b.status = 'pending_approval')::bigint as pending_count,
  COUNT(*) FILTER (WHERE b.status = 'needs_confirmation')::bigint as needs_date_count,
  COUNT(*) FILTER (WHERE b.status = 'declined')::bigint as declined_count
FROM public.bookings b
LEFT JOIN public.user_roles am ON am.user_id = b.account_manager_id AND am.role = 'account_manager'
LEFT JOIN public.profiles p ON p.user_id = b.account_manager_id
GROUP BY COALESCE(am.user_id, b.account_manager_id), p.first_name, p.full_name

UNION ALL

SELECT 
  COALESCE(cc.user_id, b.creator_id) as user_id,
  'content_creator'::text as role_type,
  COALESCE(p.first_name, p.full_name, 'Unknown') as display_name,
  COUNT(*)::bigint as total_bookings,
  COUNT(*) FILTER (WHERE b.status IN ('approved', 'confirmed', 'completed'))::bigint as approved_count,
  COUNT(*) FILTER (WHERE b.status = 'pending_approval')::bigint as pending_count,
  COUNT(*) FILTER (WHERE b.status = 'needs_confirmation')::bigint as needs_date_count,
  COUNT(*) FILTER (WHERE b.status = 'declined')::bigint as declined_count
FROM public.bookings b
LEFT JOIN public.user_roles cc ON cc.user_id = b.creator_id AND cc.role = 'content_creator'
LEFT JOIN public.profiles p ON p.user_id = b.creator_id
GROUP BY COALESCE(cc.user_id, b.creator_id), p.first_name, p.full_name;

-- Recreate analytics view for gear usage with security_invoker
CREATE VIEW public.analytics_gear_usage 
WITH (security_invoker=on) AS
WITH gear_from_items AS (
  SELECT 
    bi.gear_id,
    g.name as gear_name,
    g.is_bundle,
    b.status,
    b.shoot_date,
    b.client,
    b.created_at as booking_created_at
  FROM public.booking_items bi
  JOIN public.gear g ON g.id = bi.gear_id
  JOIN public.bookings b ON b.id = bi.booking_id
)
SELECT 
  gear_id,
  gear_name,
  is_bundle,
  COUNT(*)::bigint as usage_count,
  MAX(shoot_date) as last_used_date,
  COUNT(*) FILTER (WHERE status IN ('approved', 'confirmed', 'completed'))::bigint as approved_usage,
  COUNT(*) FILTER (WHERE status = 'pending_approval')::bigint as pending_usage,
  COUNT(*) FILTER (WHERE status = 'needs_confirmation')::bigint as needs_date_usage,
  COUNT(*) FILTER (WHERE status = 'declined')::bigint as declined_usage
FROM gear_from_items
GROUP BY gear_id, gear_name, is_bundle;

-- Recreate monthly financials view with security_invoker
CREATE VIEW public.analytics_financials_monthly 
WITH (security_invoker=on) AS
SELECT 
  DATE_TRUNC('month', COALESCE(b.shoot_date, b.approved_at, b.created_at)) as month,
  COUNT(*)::bigint as booking_count,
  SUM(b.total_ex_vat) as revenue_ex_vat,
  SUM(b.total_inc_vat) as revenue_inc_vat,
  AVG(b.total_ex_vat) as avg_booking_value
FROM public.bookings b
WHERE b.status IN ('approved', 'confirmed', 'completed')
GROUP BY DATE_TRUNC('month', COALESCE(b.shoot_date, b.approved_at, b.created_at))
ORDER BY month DESC;