-- Allow creators to delete their own booking items (needed for edit functionality)
CREATE POLICY "Creators can delete booking items for their bookings"
ON public.booking_items
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM bookings 
    WHERE bookings.id = booking_items.booking_id 
    AND bookings.creator_id = auth.uid()
  )
);

-- Allow creators to delete their own bookings
CREATE POLICY "Creators can delete own pending bookings"
ON public.bookings
FOR DELETE
TO authenticated
USING (
  creator_id = auth.uid() 
  AND status IN ('pending_approval', 'needs_confirmation', 'declined', 'cancelled')
);