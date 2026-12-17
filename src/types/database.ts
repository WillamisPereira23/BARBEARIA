export type UserRole = 'cliente' | 'barbeiro' | 'admin';
export type AppointmentStatus = 'agendado' | 'em_atendimento' | 'concluido' | 'no_show' | 'cancelado';
export type ServiceCategory = 'cabelo' | 'barba' | 'combo' | 'tratamento';
export type SubscriptionStatus = 'pendente' | 'ativa' | 'inadimplente' | 'cancelada';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  specialty: string | null;
  bio: string | null;
  commission_service_pct: number;
  commission_product_pct: number;
  is_active: boolean;
  loyalty_stamps: number;
  loyalty_rewards: number;
  created_at: string;
}

export interface PublicBarber {
  id: string;
  full_name: string;
  avatar_url: string | null;
  specialty: string | null;
  bio: string | null;
  rating: number;
  reviews_count: number;
}

export interface DayHours {
  open: string;
  close: string;
  closed: boolean;
}

export interface ShopSettings {
  id: 1;
  name: string;
  tagline: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  maps_url: string | null;
  instagram: string | null;
  hero_image_url: string | null;
  timezone: string;
  opening_hours: Record<string, DayHours>;
  slot_interval_min: number;
  min_advance_min: number;
  cancel_advance_min: number;
  max_advance_days: number;
  vip_extra_days: number;
  loyalty_goal: number;
  loyalty_reward: string;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  category: ServiceCategory;
  duration_min: number;
  price: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface BarberSchedule {
  id: string;
  barber_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  lunch_start: string | null;
  lunch_end: string | null;
  is_day_off: boolean;
}

export interface ScheduleBlock {
  id: string;
  barber_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
}

export interface BusySlot {
  barber_id: string;
  starts_at: string;
  ends_at: string;
  kind: 'appointment' | 'block';
}

export interface VipPlan {
  id: string;
  name: string;
  description: string | null;
  price: number;
  benefits: string[];
  included_categories: ServiceCategory[];
  allowed_weekdays: number[];
  monthly_credits: number | null;
  product_discount_pct: number;
  is_active: boolean;
  highlight: boolean;
  sort_order: number;
}

export interface UserSubscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  started_at: string;
  current_period_start: string;
  current_period_end: string;
  credits_used: number;
  gateway: string | null;
  created_at: string;
  plan?: VipPlan;
  profile?: Pick<Profile, 'full_name' | 'email' | 'phone'>;
}

export interface SubscriptionInvoice {
  id: string;
  subscription_id: string;
  amount: number;
  status: 'pendente' | 'paga' | 'falhou' | 'estornada';
  due_date: string;
  paid_at: string | null;
  payment_url: string | null;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  cost: number;
  stock: number;
  min_stock: number;
  image_url: string | null;
  is_active: boolean;
}

export interface AppointmentItem {
  id: string;
  appointment_id: string;
  item_type: 'servico' | 'produto';
  service_id: string | null;
  product_id: string | null;
  name: string;
  quantity: number;
  base_price: number;
  unit_price: number;
  total: number;
  commission_pct: number;
  commission_value: number;
}

export interface Appointment {
  id: string;
  client_id: string | null;
  client_name: string;
  client_phone: string | null;
  barber_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  total_price: number;
  discount: number;
  total_duration: number;
  notes: string | null;
  payment_method: string;
  used_vip: boolean;
  used_loyalty: boolean;
  is_priority: boolean;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  items?: AppointmentItem[];
  barber?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null;
  review?: { id: string; rating: number }[] | null;
}

export interface Transaction {
  id: string;
  type: 'entrada' | 'saida';
  category: string;
  amount: number;
  description: string | null;
  payment_method: string | null;
  appointment_id: string | null;
  barber_id: string | null;
  occurred_at: string;
}

export interface GalleryItem {
  id: string;
  image_url: string;
  title: string | null;
  barber_id: string | null;
  sort_order: number;
}

export interface Review {
  id: string;
  appointment_id: string;
  client_id: string;
  barber_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}
