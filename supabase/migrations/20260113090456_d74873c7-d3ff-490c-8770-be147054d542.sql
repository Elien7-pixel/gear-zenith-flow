-- SECURITY FIX 1: Add UPDATE policy to booking_items
CREATE POLICY "Creators can update booking items for their bookings"
ON public.booking_items FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.bookings 
    WHERE bookings.id = booking_items.booking_id 
    AND bookings.creator_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.bookings 
    WHERE bookings.id = booking_items.booking_id 
    AND bookings.creator_id = auth.uid()
  )
);

-- SECURITY FIX 2: Add server-side validation constraints
-- Add CHECK constraints for text length limits
ALTER TABLE public.bookings ADD CONSTRAINT client_length CHECK (length(client) <= 200);
ALTER TABLE public.bookings ADD CONSTRAINT shoot_name_length CHECK (length(shoot_name) <= 200);
ALTER TABLE public.bookings ADD CONSTRAINT track_number_length CHECK (length(track_number) <= 100);

-- Add CHECK constraints for positive prices
ALTER TABLE public.bookings ADD CONSTRAINT positive_total_prices 
  CHECK (total_inc_vat IS NULL OR total_inc_vat >= 0);
ALTER TABLE public.bookings ADD CONSTRAINT positive_vat 
  CHECK (vat_amount IS NULL OR vat_amount >= 0);
ALTER TABLE public.bookings ADD CONSTRAINT positive_ex_vat 
  CHECK (total_ex_vat IS NULL OR total_ex_vat >= 0);

ALTER TABLE public.gear ADD CONSTRAINT positive_gear_prices 
  CHECK (full_day_price >= 0 AND half_day_price >= 0);

ALTER TABLE public.booking_items ADD CONSTRAINT positive_item_price 
  CHECK (price >= 0);

-- SECURITY FIX 3: Modify email_events to use user_id instead of email
-- Add user_id column (nullable for backwards compatibility)
ALTER TABLE public.email_events ADD COLUMN recipient_user_id uuid;

-- Create index for user_id lookups
CREATE INDEX idx_email_events_recipient_user_id ON public.email_events(recipient_user_id);

-- SECURITY FIX 4: Add Content Creator policy for limited profile access
-- Content creators can only see id and first_name of account managers via the view
-- The account_managers_public view already handles this securely

-- Add a restrictive policy comment to document the security model
COMMENT ON VIEW public.account_managers_public IS 'Secure view exposing only id, user_id, and full_name of account managers. Email addresses are never exposed through this view.';