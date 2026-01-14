-- Add invoice email tracking columns to bookings table
ALTER TABLE public.bookings 
ADD COLUMN IF NOT EXISTS invoice_email_sent_at timestamptz NULL,
ADD COLUMN IF NOT EXISTS invoice_email_error text NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.bookings.invoice_email_sent_at IS 'Timestamp when the invoice notification email was successfully sent';
COMMENT ON COLUMN public.bookings.invoice_email_error IS 'Error message if the invoice notification email failed to send';