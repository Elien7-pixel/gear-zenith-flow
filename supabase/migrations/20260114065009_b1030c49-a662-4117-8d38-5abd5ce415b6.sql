-- Add invoicing fields to bookings table
ALTER TABLE public.bookings 
ADD COLUMN invoiced boolean NOT NULL DEFAULT false,
ADD COLUMN invoiced_at timestamp with time zone,
ADD COLUMN invoiced_by uuid;

-- Add indexes for analytics performance
CREATE INDEX IF NOT EXISTS idx_bookings_account_manager_id ON public.bookings(account_manager_id);
CREATE INDEX IF NOT EXISTS idx_bookings_creator_id ON public.bookings(creator_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_shoot_date ON public.bookings(shoot_date);
CREATE INDEX IF NOT EXISTS idx_bookings_invoiced ON public.bookings(invoiced);
CREATE INDEX IF NOT EXISTS idx_booking_items_gear_id ON public.booking_items(gear_id);
CREATE INDEX IF NOT EXISTS idx_booking_items_booking_id ON public.booking_items(booking_id);

-- Create analytics view for staff counts (uses RLS-bypassing via security_invoker=off for admin queries)
CREATE OR REPLACE VIEW public.analytics_staff_counts AS
SELECT 
  COALESCE(am.user_id, b.account_manager_id) as user_id,
  'account_manager' as role_type,
  COALESCE(p.first_name, p.full_name, 'Unknown') as display_name,
  COUNT(*) as total_bookings,
  COUNT(*) FILTER (WHERE b.status IN ('approved', 'confirmed', 'completed')) as approved_count,
  COUNT(*) FILTER (WHERE b.status = 'pending_approval') as pending_count,
  COUNT(*) FILTER (WHERE b.status = 'needs_confirmation') as needs_date_count,
  COUNT(*) FILTER (WHERE b.status = 'declined') as declined_count
FROM public.bookings b
LEFT JOIN public.user_roles am ON am.user_id = b.account_manager_id AND am.role = 'account_manager'
LEFT JOIN public.profiles p ON p.user_id = b.account_manager_id
GROUP BY COALESCE(am.user_id, b.account_manager_id), p.first_name, p.full_name

UNION ALL

SELECT 
  COALESCE(cc.user_id, b.creator_id) as user_id,
  'content_creator' as role_type,
  COALESCE(p.first_name, p.full_name, 'Unknown') as display_name,
  COUNT(*) as total_bookings,
  COUNT(*) FILTER (WHERE b.status IN ('approved', 'confirmed', 'completed')) as approved_count,
  COUNT(*) FILTER (WHERE b.status = 'pending_approval') as pending_count,
  COUNT(*) FILTER (WHERE b.status = 'needs_confirmation') as needs_date_count,
  COUNT(*) FILTER (WHERE b.status = 'declined') as declined_count
FROM public.bookings b
LEFT JOIN public.user_roles cc ON cc.user_id = b.creator_id AND cc.role = 'content_creator'
LEFT JOIN public.profiles p ON p.user_id = b.creator_id
GROUP BY COALESCE(cc.user_id, b.creator_id), p.first_name, p.full_name;

-- Create analytics view for gear usage (includes expanded bundle contents)
CREATE OR REPLACE VIEW public.analytics_gear_usage AS
WITH gear_from_items AS (
  -- Direct gear items (non-bundles)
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
  WHERE g.is_bundle = false
  
  UNION ALL
  
  -- For bundles, we count the bundle itself (bundle contents are stored as text description)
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
  WHERE g.is_bundle = true
)
SELECT 
  gear_id,
  gear_name,
  is_bundle,
  COUNT(*) as usage_count,
  MAX(shoot_date) as last_used_date,
  COUNT(*) FILTER (WHERE status IN ('approved', 'confirmed', 'completed')) as approved_usage,
  COUNT(*) FILTER (WHERE status = 'pending_approval') as pending_usage,
  COUNT(*) FILTER (WHERE status = 'needs_confirmation') as needs_date_usage,
  COUNT(*) FILTER (WHERE status = 'declined') as declined_usage
FROM gear_from_items
GROUP BY gear_id, gear_name, is_bundle;

-- Create monthly financials view (Admin only - includes totals)
CREATE OR REPLACE VIEW public.analytics_financials_monthly AS
SELECT 
  DATE_TRUNC('month', COALESCE(b.shoot_date, b.approved_at, b.created_at)) as month,
  COUNT(*) as booking_count,
  SUM(b.total_ex_vat) as revenue_ex_vat,
  SUM(b.total_inc_vat) as revenue_inc_vat,
  AVG(b.total_ex_vat) as avg_booking_value
FROM public.bookings b
WHERE b.status IN ('approved', 'confirmed', 'completed')
GROUP BY DATE_TRUNC('month', COALESCE(b.shoot_date, b.approved_at, b.created_at))
ORDER BY month DESC;

-- RLS policies for invoicing - only Admin can update invoiced fields
CREATE POLICY "Admins can update invoiced fields" 
ON public.bookings 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));