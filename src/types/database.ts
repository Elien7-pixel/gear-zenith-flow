export type AppRole = 'content_creator' | 'account_manager' | 'admin';
export type BookingStatus = 'pending_approval' | 'approved' | 'declined' | 'needs_confirmation' | 'confirmed' | 'completed' | 'cancelled';
export type DurationType = 'half_day' | 'full_day';
export type DeclineReason = 'no_budget' | 'out_of_budget' | 'cancelled';
export type GearCategory = 'cameras' | 'lenses' | 'audio' | 'monitors' | 'lights' | 'power_gimbals_wireless' | 'stands_backdrops' | 'bundles';

export interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface Gear {
  id: string;
  name: string;
  category: GearCategory;
  full_day_price: number;
  half_day_price: number;
  is_bundle: boolean;
  bundle_contents: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  creator_id: string;
  account_manager_id: string;
  client: string;
  shoot_name: string;
  track_number: string;
  shoot_date: string | null;
  shoot_duration: DurationType;
  status: BookingStatus;
  decline_reason: DeclineReason | null;
  total_ex_vat: number | null;
  vat_amount: number | null;
  total_inc_vat: number | null;
  approved_at: string | null;
  approved_by: string | null;
  xero_invoice_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingItem {
  id: string;
  booking_id: string;
  gear_id: string;
  duration: DurationType;
  price: number;
  created_at: string;
}

export interface BookingWithDetails extends Booking {
  creator?: Profile;
  account_manager?: Profile;
  items?: (BookingItem & { gear?: Gear })[];
}

export interface GearSelection {
  gear: Gear;
  duration: DurationType;
}

export const GEAR_CATEGORIES: { value: GearCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'cameras', label: 'Cameras' },
  { value: 'lenses', label: 'Lenses' },
  { value: 'audio', label: 'Audio' },
  { value: 'monitors', label: 'Monitors' },
  { value: 'lights', label: 'Lights' },
  { value: 'power_gimbals_wireless', label: 'Power/Gimbals/Wireless' },
  { value: 'stands_backdrops', label: 'Stands/Backdrops' },
  { value: 'bundles', label: 'Bundles' },
];

export const VAT_RATE = 0.15; // 15% South Africa VAT
