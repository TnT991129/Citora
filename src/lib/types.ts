import type { Appearance } from './appearance'
import type { Market } from './market'
import type { Onboarding } from './onboarding'

export type PlanKey = 'inicio' | 'basico' | 'plus' | 'ultra'
export type BusinessStatus = 'prueba' | 'activo' | 'vencido'
export type AppointmentStatus = 'pendiente' | 'confirmada' | 'completada' | 'no_asistio' | 'cancelada'
export type PayMethod = 'efectivo' | 'transferencia' | 'otro'

export interface Business {
  id: string
  owner_id: string
  slug: string
  code: string
  /** Versión de Citora: 'cu' (Cuba) o 'int' (internacional, citora-app.com; Cuba en /cu/). La cambia el administrador. */
  market: Market
  /** Idioma del panel del dueño ('es' o 'en'): en él le llegan los avisos push a él y a sus clientes */
  lang?: 'es' | 'en'
  name: string
  business_type: string
  whatsapp: string
  address: string | null
  description: string | null
  logo_url: string | null
  color_primary: string
  cover_url: string | null
  appearance: Appearance
  timezone: string
  currency: string
  usd_prices: boolean
  usd_rate: number | null
  policies: string | null
  min_notice_hours: number
  max_days_ahead: number
  cancel_notice_hours: number
  reschedule_notice_hours: number
  max_reschedules: number | null
  max_pending_bookings: number | null
  max_daily_bookings: number | null
  deposit_enabled: boolean
  /** Quitar «Reservas con Citora» de su web (solo cuenta con Pro o Equipo, en la internacional) */
  hide_brand?: boolean
  /** Pedir el correo como obligatorio al reservar (solo cuenta si el plan manda correos) */
  require_email?: boolean
  /** Correo de la cuenta PayPal del negocio: ahí va el depósito pagado con tarjeta o PayPal */
  deposit_paypal?: string | null
  deposit_amount: number | null
  deposit_instructions: string | null
  /** Horas que tiene el cliente para subir la captura del depósito; si no, la cita se cancela sola. Null: no se cancela. */
  deposit_hours?: number | null
  loyalty_enabled: boolean
  loyalty_every: number | null
  loyalty_reward: string | null
  /** Descuento que se aplica al canjear en una cita; null = lo entrega el dueño (desde la 1.8) */
  loyalty_percent?: number | null
  /** La tarjeta es solo para los clientes que elija el dueño (falta si la base es anterior) */
  loyalty_selected?: boolean
  slot_capacity: number
  /** Los turnos se pueden pasar de tiempo: una cita no ocupa el turno siguiente (ver _block_end) */
  allow_overrun?: boolean
  owner_name?: string | null
  owner_specialty?: string | null
  /** Cortesía de Citora: no paga mensualidad (el plan no vence) */
  comped?: boolean
  /** Primeros pasos y herramientas activas (ver lib/onboarding.ts). Falta si la base es anterior a la 1.4. */
  onboarding?: Onboarding
  /** Meta de ingresos del mes (Estadísticas). Vacía: sin meta */
  monthly_goal?: number | null
  /** Texto propio del recordatorio de WhatsApp (ver lib/reminderText.ts). Vacío: el de Citora */
  reminder_text?: string | null
  plan: PlanKey | null
  trial_ends_at: string
  paid_until: string | null
  created_at: string
}

export interface Service {
  id: string
  business_id: string
  name: string
  description: string | null
  photo_url: string | null
  /** Fotos extra (la principal es photo_url). Falta si la base es anterior a esta columna. */
  photos?: string[]
  price: number
  duration_min: number
  position: number
  active: boolean
  is_extra: boolean
  /** Se ocultó solo porque la profesional que lo hacía dejó el equipo */
  hidden_with_staff?: string | null
  options: ServiceOption[]
  /** El cliente puede elegir varias opciones a la vez (se suman los precios) */
  multi_options: boolean
  /** Minutos para limpiar o preparar después: no se pueden reservar. Falta si la base es anterior a la 1.7 */
  cleanup_min?: number
}

/** Opción de precio dentro de un servicio. Todas duran lo mismo. */
export interface ServiceOption {
  id: string
  name: string
  price: number
}

export interface ScheduleDay {
  business_id: string
  weekday: number
  is_open: boolean
  slots: string[]
}

export interface ClosedDay {
  business_id: string
  day: string
  reason: string | null
}

export interface ClosedSlot {
  id: string
  business_id: string
  day: string
  start_time: string
  end_time: string
  reason: string | null
}

export interface AppointmentService {
  id?: string | null
  option_id?: string | null
  name: string
  price: number
  duration_min: number
}

export interface Appointment {
  /** Descuento por el premio de la tarjeta de fidelidad, ya restado del total */
  loyalty_discount?: number
  id: string
  business_id: string
  token: string
  /** Captura del depósito que subió el cliente (almacén "deposit-proofs") */
  deposit_proof_path?: string | null
  /** Depósito pagado con PayPal o tarjeta (va directo a la cuenta PayPal del negocio) */
  deposit_paid_at?: string | null
  deposit_paid_amount?: number | null
  starts_at: string
  ends_at: string
  customer_name: string
  customer_phone: string
  /** Correo que dejó al reservar (Pro y Equipo, internacional) */
  customer_email?: string | null
  customer_note: string | null
  total: number
  usd_rate: number | null
  status: AppointmentStatus
  source: 'web' | 'manual'
  cancelled_by: string | null
  reschedule_count: number
  internal_note: string | null
  created_at: string
  discount_code: string | null
  discount: number
  reminded_at: string | null
  staff_id: string | null
  /** Cobro real (ver lib/payment.ts). Vacío = sin apuntar: cuenta como cobrado el total */
  paid_amount?: number | null
  tip?: number
  pay_method?: PayMethod | null
  paid_at?: string | null
  /** Minutos de limpieza después de la cita */
  cleanup_min?: number
  /** Cita fija a la que pertenece (se repite sola) */
  series_id?: string | null
  appointment_services?: AppointmentService[]
}

export interface Staff {
  id: string
  business_id: string
  name: string
  photo_url: string | null
  /** Enlace privado para que cambie sus servicios y su horario (solo lo ve el dueño) */
  edit_token?: string | null
  /** true = solo hace sus propios servicios (los crea con su enlace); false = sin ninguno marcado, hace todos */
  own_services?: boolean
  specialty?: string | null
  /** % de comisión sobre lo que factura (Estadísticas). Vacío: sin comisión */
  commission_pct?: number | null
  /** Quitado del equipo pero con citas: se guarda para no perder su historial. No sale en Equipo */
  removed_at?: string | null
  active: boolean
  position: number
  created_at: string
}

export interface StaffScheduleDay {
  staff_id: string
  weekday: number
  is_open: boolean
  slots: string[]
}

export interface StaffService {
  staff_id: string
  service_id: string
}

export interface PublicStaff {
  id: string
  name: string
  photo_url: string | null
  /** Vacío = puede con todos los servicios */
  service_ids: string[]
  /** false = solo hace los de service_ids aunque esté vacía (falta en bases anteriores a la 1.4) */
  all_services?: boolean
  /** Ej. "Uñas": sus servicios salen agrupados con este título */
  specialty?: string | null
  /** Días en que trabaja si tiene horario propio (0 = domingo); null = los del negocio */
  open_days?: number[] | null
  /** Sus precios propios: {"<servicio>": 25, "<servicio>:<opción>": 30} (ver lib/staffPrices.ts) */
  prices?: Record<string, number>
}

/** Precio propio de un profesional en un servicio (o en una de sus opciones; '' = sin opciones) */
export interface StaffServicePrice {
  staff_id: string
  service_id: string
  option_id: string
  price: number
}

/** Cita fija: se repite sola cada semana o cada 15 días */
export interface AppointmentSeries {
  id: string
  every_days: 7 | 14
  start_day: string
  local_time: string
  active: boolean
}

/** owner_staff_stats: lo de cada profesional en un periodo (id null = la agenda del dueño) */
export interface StaffStats {
  id: string | null
  name: string
  photo_url: string | null
  active: boolean
  bookings: number
  done: number
  customers: number
  no_shows: number
  revenue: number
  tips: number
  commission_pct: number | null
  commission: number
  /** En el periodo tuvo más de un %, o uno distinto del de ahora */
  commission_changed?: boolean
}

export interface Discount {
  id: string
  business_id: string
  code: string
  percent: number | null
  amount: number | null
  active: boolean
  valid_until: string | null
  max_uses: number | null
  uses: number
  created_at: string
}

export interface Package {
  id: string
  business_id: string
  name: string
  sessions: number
  price: number
  active: boolean
  created_at: string
}

export interface CustomerPackage {
  id: string
  business_id: string
  package_id: string | null
  customer_phone: string
  package_name: string
  sessions_total: number
  sessions_left: number
  note: string | null
  sold_at: string
}

export interface Expense {
  id: string
  business_id: string
  day: string
  amount: number
  category: string
  note: string | null
  created_at: string
}

/** Compra grande del negocio (no cuenta como gasto del mes) */
export interface Investment {
  id: string
  business_id: string
  day: string
  amount: number
  name: string
  note: string | null
  created_at: string
}

/** owner_investments: total invertido, ganancia desde la primera y ganancia media por mes (90 días) */
export interface InvestmentsSummary {
  invested: number
  since: string | null
  recovered: number
  monthly: number
}

/** Un gasto o un ingreso extra (los ingresos guardan además cómo se cobraron) */
export interface MoneyEntry extends Expense {
  pay_method?: PayMethod | null
  /** Gasto apuntado solo desde un gasto fijo */
  recurring_id?: string | null
}

/** Gasto fijo de cada mes: se apunta solo en Gastos el día del mes que toca */
export interface RecurringExpense {
  id: string
  business_id: string
  amount: number
  category: string
  note: string | null
  day_of_month: number
  active: boolean
  start_month: string
  applied_until: string | null
  created_at: string
}

export interface WaitlistEntry {
  id: string
  business_id: string
  day: string
  customer_name: string
  customer_phone: string
  note: string | null
  status: 'esperando' | 'avisado' | 'descartado'
  created_at: string
}

export interface MyStatus {
  status: BusinessStatus
  effective_plan: PlanKey | null
  plan: PlanKey | null
  trial_ends_at: string
  paid_until: string | null
  /** Mandó un comprobante que aún no se ha revisado (no viene si la base de datos es anterior) */
  pending_claim?: boolean
  code: string
}

export type PaymentClaimStatus = 'pendiente' | 'aprobado' | 'rechazado'

export interface PaymentClaim {
  id: string
  business_id: string
  months: number
  amount: number | null
  /** CUP (Cuba) o USD (versión internacional) */
  currency?: 'CUP' | 'USD'
  note: string | null
  proof_path: string | null
  status: PaymentClaimStatus
  admin_note: string | null
  created_at: string
  resolved_at: string | null
}

export interface PublicService {
  id: string
  name: string
  description: string | null
  photo_url: string | null
  /** Fotos extra para el panel del servicio (la principal es photo_url) */
  photos?: string[]
  price: number
  duration_min: number
  is_extra?: boolean
  options?: ServiceOption[]
  multi_options?: boolean
}

export interface PublicBusiness {
  /** Tarjeta de fidelidad, si el negocio la tiene encendida */
  loyalty?: { every: number; reward: string | null } | null
  id?: string
  name: string
  slug: string
  market?: Market
  accepting: boolean
  logo_url: string | null
  color_primary: string
  cover_url?: string | null
  appearance?: Appearance
  business_type?: string
  whatsapp?: string
  address?: string | null
  description?: string | null
  /** El dueño también atiende: sus servicios salen con su nombre y su especialidad */
  owner_name?: string | null
  owner_specialty?: string | null
  timezone?: string
  currency?: string
  usd_prices?: boolean
  usd_rate?: number | null
  policies?: string | null
  min_notice_hours?: number
  max_days_ahead?: number
  cancel_notice_hours?: number
  reschedule_notice_hours?: number
  max_reschedules?: number | null
  deposit_enabled?: boolean
  deposit_amount?: number | null
  deposit_instructions?: string | null
  plan?: PlanKey
  /** Pro o Equipo (internacional) con la marca de Citora quitada de su web */
  hide_brand?: boolean
  /** Pro o Equipo (internacional): se pide el correo al reservar para mandar confirmación y recordatorio */
  email_reminders?: boolean
  /** El negocio pide el correo como obligatorio (businesses.require_email) */
  email_required?: boolean
  /** El cliente paga el depósito con tarjeta o PayPal desde la página de su cita */
  deposit_online?: boolean
  deposit_paypal?: string | null
  paypal_client_id?: string | null
  today?: string
  services?: PublicService[]
  schedule?: { weekday: number; is_open: boolean }[]
  closed_days?: string[]
  rating?: { avg: number | null; count: number } | null
  staff?: PublicStaff[]
  reviews?: PublicReview[]
  gallery?: GalleryPhoto[]
}

export interface PublicReview {
  name: string
  rating: number
  comment: string | null
  reply: string | null
  created_at: string
}

export type ModerationStatus = 'pendiente' | 'aprobada' | 'rechazada'

export interface GalleryPhoto {
  id: string
  url: string
  caption: string | null
  position?: number
  moderation_status?: ModerationStatus
  moderation_note?: string | null
}

export interface Review {
  id: string
  business_id: string
  appointment_id: string
  customer_name: string
  rating: number
  comment: string | null
  reply: string | null
  hidden: boolean
  created_at: string
}

export interface CustomerSummary {
  phone: string
  name: string
  /** Último correo que dejó al reservar (Pro y Equipo, internacional) */
  email?: string | null
  bookings: number
  visits: number
  no_shows: number
  cancelled: number
  spent: number
  first_at: string
  last_visit: string | null
  next_at: string | null
  note: string | null
  tags: string[]
  /** Cumpleaños "MM-DD", sin el año */
  birthday?: string | null
}

export interface OwnerStats {
  summary: {
    bookings: number
    done: number
    upcoming: number
    cancelled: number
    no_shows: number
    revenue: number
    expected: number
    web: number
    manual: number
    customers: number
    new_customers: number
    expenses: number
    // Cobro real: no vienen si la base de datos aún no tiene schema.sql al día
    tips?: number
    owed?: number
    owed_count?: number
    by_method?: { efectivo: number; transferencia: number; otro: number; sin_apuntar: number }
    other_income?: number
    other_income_by_method?: { efectivo: number; transferencia: number; otro: number }
  }
  by_day: { day: string; bookings: number; revenue: number; expenses: number; other_income?: number }[]
  incomes_by_category?: { category: string; total: number }[]
  expenses_by_category: { category: string; total: number }[]
  top_services: { name: string; count: number; revenue: number }[]
  by_weekday: number[]
  by_hour: { hour: number; count: number }[]
}

export interface PublicBooking {
  token: string
  /** Si el negocio pide depósito: importe, instrucciones, si ya subió la captura y hasta cuándo puede */
  deposit?: {
    amount: number | null
    instructions: string | null
    sent: boolean
    deadline: string | null
    /** Ya pagado con PayPal o tarjeta */
    paid?: boolean
    paid_amount?: number | null
    /** Correo PayPal del negocio y app de Citora en PayPal: si están, se paga aquí con tarjeta o PayPal */
    paypal?: string | null
    paypal_client_id?: string | null
  } | null
  starts_at: string
  ends_at: string
  customer_name: string
  customer_phone: string
  customer_note: string | null
  total: number
  usd_rate?: number | null
  discount?: number
  discount_code?: string | null
  staff_id?: string | null
  staff_name?: string | null
  status: AppointmentStatus
  reschedule_count: number
  can_cancel: boolean
  can_edit: boolean
  services: AppointmentService[]
  can_review: boolean
  review: { rating: number; comment: string | null; reply: string | null } | null
  /** Descuento por el premio de la tarjeta de fidelidad, ya restado del total */
  loyalty_discount?: number
  /** stamps: sellos de su tarjeta de fidelidad (falta si la base aún no está actualizada) */
  customer: { visits: number; bookings: number; since: string | null; stamps?: number | null } | null
  business: {
    id?: string
    name: string
    slug: string
    market?: Market
    whatsapp: string
    address: string | null
    logo_url: string | null
    color_primary: string
    timezone: string
    currency: string
    cancel_notice_hours: number
    reschedule_notice_hours: number
    max_reschedules: number | null
    loyalty_enabled: boolean
    loyalty_every: number | null
    loyalty_reward: string | null
    appearance?: Appearance
    hide_brand?: boolean
  }
}

export type SurveyQuestionType = 'estrellas' | 'si_no' | 'texto'

export interface SurveyQuestion {
  id: string
  type: SurveyQuestionType
  text: string
}

/** Respuestas de un dueño: { p1: 5, p2: true, p3: 'texto' } */
export type SurveyAnswers = Record<string, number | boolean | string>

/** Encuesta que el administrador manda a los dueños (ver owner_surveys en schema.sql) */
export interface OwnerSurvey {
  id: string
  title: string
  intro: string | null
  questions: SurveyQuestion[]
}

export interface Prices {
  basico: number
  plus: number
  ultra: number
  trial_days?: number
  /** Días de prueba de la versión internacional (los de Cuba si no tiene propios). Falta si la base es anterior. */
  trial_days_int?: number
  /** Versión internacional: precios en USD (int_inicio = Básico, int_basico = Pro, int_ultra = Equipo) */
  int_inicio?: number
  int_basico?: number
  int_ultra?: number
  /** Descuento (%) por pagar 3 o más meses y 6 o más meses */
  discount_3m?: number
  discount_6m?: number
  /** Versión internacional: tipos de cambio del día (unidades por 1 USD), para el precio aproximado */
  fx?: Record<string, number>
}

/** Un movimiento de la tarjeta de fidelidad de un cliente (owner_loyalty_card) */
export interface LoyaltyEntry {
  id: string
  kind: 'inicio' | 'ajuste' | 'canje'
  stamps: number
  reward: string | null
  percent: number | null
  note: string | null
  created_at: string
  appointment_id: string | null
  /** El premio volvió porque su cita se canceló o el cliente no vino */
  returned: boolean
}

/** Un cliente con sellos (owner_loyalty) */
export interface LoyaltyCustomer {
  phone: string
  name: string
  stamps: number
  last_visit: string | null
  next_at: string | null
}
