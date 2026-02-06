-- Create secure functions for analytics access with role-based authorization
-- This prevents direct access to analytics views and enforces role checks

-- Create a function to check if user is admin before allowing access to financial analytics
CREATE OR REPLACE FUNCTION public.get_financial_analytics_monthly()
RETURNS TABLE (
  month timestamp with time zone,
  booking_count bigint,
  revenue_ex_vat numeric,
  revenue_inc_vat numeric,
  avg_booking_value numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins to access financial data
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Access denied: Admin role required for financial analytics';
  END IF;
  
  RETURN QUERY SELECT 
    afm.month,
    afm.booking_count,
    afm.revenue_ex_vat,
    afm.revenue_inc_vat,
    afm.avg_booking_value
  FROM public.analytics_financials_monthly afm;
END;
$$;

-- Grant execute on this function only to authenticated users (the function itself checks for admin role)
GRANT EXECUTE ON FUNCTION public.get_financial_analytics_monthly() TO authenticated;

-- Revoke direct SELECT on analytics_financials_monthly from authenticated users
REVOKE SELECT ON public.analytics_financials_monthly FROM authenticated;
REVOKE SELECT ON public.analytics_financials_monthly FROM anon;

-- For gear analytics, restrict to admin and account_manager
CREATE OR REPLACE FUNCTION public.get_gear_analytics()
RETURNS TABLE (
  gear_id uuid,
  gear_name text,
  is_bundle boolean,
  usage_count bigint,
  last_used_date timestamp with time zone,
  approved_usage bigint,
  pending_usage bigint,
  needs_date_usage bigint,
  declined_usage bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins and account managers to access gear analytics
  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'account_manager'::app_role)) THEN
    RAISE EXCEPTION 'Access denied: Admin or Account Manager role required for gear analytics';
  END IF;
  
  RETURN QUERY SELECT 
    agu.gear_id,
    agu.gear_name,
    agu.is_bundle,
    agu.usage_count,
    agu.last_used_date,
    agu.approved_usage,
    agu.pending_usage,
    agu.needs_date_usage,
    agu.declined_usage
  FROM public.analytics_gear_usage agu;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_gear_analytics() TO authenticated;

-- Revoke direct access to gear analytics view
REVOKE SELECT ON public.analytics_gear_usage FROM authenticated;
REVOKE SELECT ON public.analytics_gear_usage FROM anon;

-- For staff analytics, restrict to admin and account_manager
CREATE OR REPLACE FUNCTION public.get_staff_analytics()
RETURNS TABLE (
  user_id uuid,
  display_name text,
  role_type text,
  total_bookings bigint,
  approved_count bigint,
  pending_count bigint,
  needs_date_count bigint,
  declined_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow admins and account managers to access staff analytics
  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'account_manager'::app_role)) THEN
    RAISE EXCEPTION 'Access denied: Admin or Account Manager role required for staff analytics';
  END IF;
  
  RETURN QUERY SELECT 
    sc.user_id,
    sc.display_name,
    sc.role_type,
    sc.total_bookings,
    sc.approved_count,
    sc.pending_count,
    sc.needs_date_count,
    sc.declined_count
  FROM public.analytics_staff_counts sc;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_staff_analytics() TO authenticated;

-- Revoke direct access to staff analytics view
REVOKE SELECT ON public.analytics_staff_counts FROM authenticated;
REVOKE SELECT ON public.analytics_staff_counts FROM anon;

-- Note: account_managers_public view is intentionally public for the AM dropdown
-- It only exposes user_id, full_name, and first_name of account managers
-- This is a business requirement for booking forms