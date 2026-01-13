-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('content_creator', 'account_manager', 'admin');

-- Create enum for booking status
CREATE TYPE public.booking_status AS ENUM ('pending_approval', 'approved', 'declined', 'needs_confirmation', 'confirmed', 'completed', 'cancelled');

-- Create enum for duration type
CREATE TYPE public.duration_type AS ENUM ('half_day', 'full_day');

-- Create enum for decline reason
CREATE TYPE public.decline_reason AS ENUM ('no_budget', 'out_of_budget', 'cancelled');

-- Create enum for gear category
CREATE TYPE public.gear_category AS ENUM ('cameras', 'lenses', 'audio', 'monitors', 'lights', 'power_gimbals_wireless', 'stands_backdrops', 'bundles');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Create gear table
CREATE TABLE public.gear (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category gear_category NOT NULL,
  full_day_price DECIMAL(10, 2) NOT NULL,
  half_day_price DECIMAL(10, 2) NOT NULL,
  is_bundle BOOLEAN NOT NULL DEFAULT false,
  bundle_contents TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create bookings table
CREATE TABLE public.bookings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_manager_id UUID NOT NULL REFERENCES auth.users(id),
  client TEXT NOT NULL,
  shoot_name TEXT NOT NULL,
  track_number TEXT NOT NULL,
  shoot_date TIMESTAMP WITH TIME ZONE,
  shoot_duration duration_type NOT NULL,
  status booking_status NOT NULL DEFAULT 'pending_approval',
  decline_reason decline_reason,
  total_ex_vat DECIMAL(10, 2),
  vat_amount DECIMAL(10, 2),
  total_inc_vat DECIMAL(10, 2),
  approved_at TIMESTAMP WITH TIME ZONE,
  approved_by UUID REFERENCES auth.users(id),
  xero_invoice_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create booking items table (gear selected for a booking)
CREATE TABLE public.booking_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  gear_id UUID NOT NULL REFERENCES public.gear(id),
  duration duration_type NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gear ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_items ENABLE ROW LEVEL SECURITY;

-- Create security definer function for role checking
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Account managers can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.has_role(auth.uid(), 'account_manager'));

-- User roles policies
CREATE POLICY "Users can view own role"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own role"
  ON public.user_roles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- Gear policies (all authenticated users can view gear)
CREATE POLICY "Authenticated users can view active gear"
  ON public.gear FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admins can manage all gear"
  ON public.gear FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Bookings policies
CREATE POLICY "Creators can view own bookings"
  ON public.bookings FOR SELECT
  USING (auth.uid() = creator_id);

CREATE POLICY "Creators can create bookings"
  ON public.bookings FOR INSERT
  WITH CHECK (auth.uid() = creator_id);

CREATE POLICY "Creators can update own pending bookings"
  ON public.bookings FOR UPDATE
  USING (auth.uid() = creator_id AND status IN ('pending_approval', 'needs_confirmation'));

CREATE POLICY "Account managers can view assigned bookings"
  ON public.bookings FOR SELECT
  USING (auth.uid() = account_manager_id);

CREATE POLICY "Account managers can update assigned bookings"
  ON public.bookings FOR UPDATE
  USING (auth.uid() = account_manager_id);

CREATE POLICY "Admins can manage all bookings"
  ON public.bookings FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Booking items policies
CREATE POLICY "Users can view booking items for their bookings"
  ON public.booking_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings 
      WHERE bookings.id = booking_items.booking_id 
      AND (bookings.creator_id = auth.uid() OR bookings.account_manager_id = auth.uid())
    )
  );

CREATE POLICY "Creators can insert booking items"
  ON public.booking_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.bookings 
      WHERE bookings.id = booking_items.booking_id 
      AND bookings.creator_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage all booking items"
  ON public.booking_items FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data ->> 'full_name');
  RETURN NEW;
END;
$$;

-- Trigger for new user
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Timestamp triggers
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_gear_updated_at
  BEFORE UPDATE ON public.gear
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();