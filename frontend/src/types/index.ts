export type UserRole = 'admin' | 'receptionist' | 'trainer' | 'member';

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  is_active: boolean;
  is_superuser: boolean;
  roles: UserRole[];
  created_at: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  description?: string;
  duration_days: number;
  base_price_paise: number;
  joining_fee_paise: number;
  benefits?: string[];
  is_active: boolean;
  created_at: string;
}

export interface Subscription {
  id: string;
  member_id: string;
  plan_id: string;
  plan_name?: string;
  start_date: string;
  end_date: string;
  original_price_paise: number;
  discount_amount_paise: number;
  final_price_paise: number;
  amount_paid_paise: number;
  outstanding_balance_paise: number;
  status: 'active' | 'expiring_soon' | 'expired' | 'frozen' | 'cancelled';
  plan?: MembershipPlan;
  member?: Member;
  created_at?: string;
}

export interface Member {
  id: string;
  user_id?: string;
  member_code: string;
  full_name: string;
  email: string;
  phone: string;
  date_of_birth?: string;
  gender?: string;
  profile_photo_url?: string;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  registration_date: string;
  fitness_goals?: string;
  medical_notes?: string;
  assigned_trainer_id?: string;
  trainer?: {
    id: string;
    full_name?: string;
    specialization?: string;
    user?: {
      full_name: string;
      email: string;
    };
  };
  status: 'active' | 'inactive' | 'archived';
  is_archived: boolean;
  created_at: string;
  active_subscription?: Subscription;
}

export interface MemberImportSummary {
  total_processed: number;
  imported_count: number;
  duplicates_skipped: number;
  errors: string[];
}

export interface Payment {
  id: string;
  member_id: string;
  member_name?: string;
  member_code?: string;
  subscription_id?: string;
  invoice_id?: string;
  amount_paise: number;
  currency: string;
  payment_method: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
  transaction_reference?: string;
  payment_date: string;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  notes?: string;
  member?: {
    full_name: string;
    member_code: string;
  };
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unit_price_paise: number;
  total_paise: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  member_id: string;
  subscription_id?: string;
  invoice_date: string;
  due_date?: string;
  subtotal_paise: number;
  discount_paise: number;
  tax_paise: number;
  total_paise: number;
  amount_paid_paise: number;
  status: 'draft' | 'issued' | 'paid' | 'partially_paid' | 'overdue' | 'cancelled';
  member_name?: string;
  member_code?: string;
  member_phone?: string;
  member_email?: string;
  member_address?: string;
  items?: InvoiceItem[];
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  category: 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio' | 'full_body';
  description?: string;
  target_muscle_group?: string;
  instructions?: string;
  image_url?: string;
  equipment_name?: string;
  difficulty_level: 'beginner' | 'intermediate' | 'advanced';
  safety_instructions?: string;
  is_archived: boolean;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  member_id: string;
  member_name?: string;
  trainer_id?: string;
  trainer_name?: string;
  goal?: string;
  start_date: string;
  end_date?: string;
  days_per_week: number;
  status: 'active' | 'completed' | 'archived';
  notes?: string;
  days?: WorkoutPlanDay[];
  created_at: string;
}

export interface WorkoutPlanDay {
  id: string;
  plan_id: string;
  day_name: string;
  day_number: number;
  exercises?: WorkoutPlanExercise[];
}

export interface WorkoutPlanExercise {
  id: string;
  plan_day_id: string;
  exercise_id: string;
  order_index: number;
  sets: number;
  target_reps?: number;
  target_duration_seconds?: number;
  target_weight_kg?: number;
  rest_period_seconds: number;
  trainer_notes?: string;
  exercise?: Exercise;
}

export interface WorkoutLog {
  id: string;
  member_id: string;
  plan_id?: string;
  exercise_id: string;
  log_date: string;
  notes?: string;
  exercise?: Exercise;
  sets?: WorkoutLogSet[];
  created_at: string;
}

export interface WorkoutLogSet {
  id: string;
  set_number: number;
  reps?: number;
  weight_kg?: number;
  duration_seconds?: number;
  distance_meters?: number;
  incline?: number;
  resistance?: number;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  description?: string;
  is_active: boolean;
  created_at?: string;
}

export interface Expense {
  id: string;
  category_id: string;
  description: string;
  amount_paise: number;
  expense_date: string;
  payment_method?: string;
  vendor?: string;
  receipt_url?: string;
  is_archived: boolean;
  category?: ExpenseCategory;
  created_at: string;
}

export interface ExpenseSummary {
  total_amount_paise: number;
  total_count: number;
  by_category: {
    category_id: string;
    category_name: string;
    total_amount_paise: number;
    count: number;
  }[];
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'membership_expiry' | 'payment' | 'workout' | 'system';
  is_read: boolean;
  link?: string;
  created_at: string;
}

export interface NotificationPreference {
  user_id: string;
  email_enabled: boolean;
  sms_enabled: boolean;
  in_app_enabled: boolean;
  expiry_reminder_days: number[];
}

export interface DashboardKPIs {
  total_members: number;
  active_memberships: number;
  expiring_soon_count: number;
  expired_memberships: number;
  revenue_collected_paise: number;
  revenue_month_paise: number;
  outstanding_balance_paise: number;
  total_expenses_paise: number;
  expenses_month_paise: number;
  operating_surplus_paise: number;
}

export interface RevenueTrendItem {
  month: string;
  month_key: string;
  revenue_paise: number;
  expenses_paise: number;
  surplus_paise: number;
}

export interface PlanDistributionItem {
  plan_id: string;
  plan_name: string;
  member_count: number;
  percentage: number;
}

export interface RecentSubscriptionItem {
  id: string;
  member_name: string;
  member_code: string;
  plan_name: string;
  start_date: string;
  amount_paise: number;
  status: string;
}

export interface ExpiringSoonItem {
  subscription_id: string;
  member_id: string;
  member_name: string;
  member_code: string;
  member_phone?: string;
  plan_name: string;
  end_date: string;
  days_remaining: number;
}

export interface DashboardOverview {
  kpis: DashboardKPIs;
  revenue_trends: RevenueTrendItem[];
  plan_distribution: PlanDistributionItem[];
  recent_subscriptions: RecentSubscriptionItem[];
  expiring_soon: ExpiringSoonItem[];
}
