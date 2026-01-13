-- Add first_name to profiles for email personalization
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name TEXT;

-- Create email event types enum
CREATE TYPE public.email_event_type AS ENUM (
  'booking_submitted_am_approval',
  'booking_approved_cc_notify',
  'booking_declined_cc_notify',
  'booking_needs_confirmation_cc_notify',
  'booking_updated_reapproval_am',
  'xero_draft_created_admin_notify',
  'email_send_failed_alert'
);

-- Create email_events table for idempotency
CREATE TABLE public.email_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  event_type email_event_type NOT NULL,
  booking_version TIMESTAMP WITH TIME ZONE NOT NULL,
  recipient_email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  provider_message_id TEXT,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for idempotency checks
CREATE UNIQUE INDEX idx_email_events_idempotency 
ON public.email_events (booking_id, event_type, booking_version, recipient_email) 
WHERE status = 'sent';

-- Create index for failure lookups
CREATE INDEX idx_email_events_failures 
ON public.email_events (booking_id, event_type, created_at) 
WHERE status = 'failed';

-- Enable RLS
ALTER TABLE public.email_events ENABLE ROW LEVEL SECURITY;

-- Admins can view all email events
CREATE POLICY "Admins can view all email events"
ON public.email_events
FOR SELECT
USING (has_role(auth.uid(), 'admin'));

-- Service role can insert email events (edge function uses service role)
CREATE POLICY "Service role can insert email events"
ON public.email_events
FOR INSERT
WITH CHECK (true);

-- Service role can update email events
CREATE POLICY "Service role can update email events"
ON public.email_events
FOR UPDATE
USING (true);