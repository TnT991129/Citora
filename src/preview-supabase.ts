// SOLO PARA LA VISTA PREVIA: sustituye al cliente de Supabase con datos de ejemplo.
// No se conecta a ninguna base de datos (no lee ni escribe nada real).
/* eslint-disable @typescript-eslint/no-explicit-any */
export const supabaseConfigured = true

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'
const now = new Date()
const iso = (dayOffset: number, h: number, m = 0) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, h, m)
  return d.toISOString()
}
const mins = (s: string, n: number) => new Date(new Date(s).getTime() + n * 60000).toISOString()

const BIZ = 'b1'
const business = {
  id: BIZ, owner_id: 'u1', slug: 'barberia-leo', code: 'LEO-2048', market: null, lang: undefined,
  name: 'Barbería Leo', business_type: 'barberia', whatsapp: '13055551234', address: 'Calle 8, Miami',
  description: 'Cortes clásicos y modernos', logo_url: null, color_primary: '#ff6b1a', cover_url: null,
  appearance: {}, timezone: tz, currency: 'USD', usd_prices: false, usd_rate: null, policies: null,
  min_notice_hours: 1, max_days_ahead: 30, cancel_notice_hours: 2, reschedule_notice_hours: 2,
  max_reschedules: 2, max_pending_bookings: null, max_daily_bookings: null, deposit_enabled: false,
  deposit_amount: null, deposit_instructions: null, loyalty_enabled: true, loyalty_every: 6,
  loyalty_reward: 'Corte gratis', slot_capacity: 1, owner_name: 'Leo', monthly_goal: 4000,
  onboarding: { tutorial: now.toISOString(), all_done: now.toISOString(), steps: { precios: '1', ver: '1', prueba: '1', avisos: '1', compartir: '1', primera: '1' } },
  plan: 'plus', trial_ends_at: iso(20, 0), paid_until: iso(20, 0), created_at: iso(-90, 10),
}

const services = [
  { id: 's1', name: 'Corte', price: 25, duration_min: 30 },
  { id: 's2', name: 'Barba', price: 15, duration_min: 30 },
  { id: 's3', name: 'Corte y barba', price: 35, duration_min: 60 },
  { id: 's4', name: 'Corte niño', price: 18, duration_min: 30 },
].map((s, i) => ({ ...s, business_id: BIZ, description: null, photo_url: null, photos: [], position: i, active: true, is_extra: false, options: [], multi_options: false }))

const staff = [
  { id: 't1', name: 'Leo', specialty: 'Barbero', position: 0 },
  { id: 't2', name: 'Andrés', specialty: 'Barbero', position: 1 },
].map((s) => ({ ...s, business_id: BIZ, photo_url: null, active: true, own_services: false, created_at: iso(-60, 9) }))

const people = ['Carlos R.', 'Andrés M.', 'Luis T.', 'Jorge C.', 'Miguel P.', 'David S.', 'Pablo G.', 'Sergio L.', 'Raúl V.', 'Iván F.']
let n = 0
const appt = (day: number, h: number, m: number, svc: number, status: string, staffId = 't1', source = 'web') => {
  const s = services[svc]
  const starts = iso(day, h, m)
  const who = people[n++ % people.length]
  return {
    id: `a${n}`, business_id: BIZ, token: `tk${n}`, starts_at: starts, ends_at: mins(starts, s.duration_min),
    customer_name: who, customer_phone: `1305555${String(1000 + n)}`, customer_note: null, total: s.price, usd_rate: null,
    status, source, cancelled_by: null, reschedule_count: 0, internal_note: null, created_at: iso(day - 1, 23, 40),
    discount_code: null, discount: 0, reminded_at: null, staff_id: staffId, paid_amount: null, tip: 0, pay_method: null, paid_at: null,
    appointment_services: [{ name: s.name, price: s.price, duration_min: s.duration_min }],
  }
}
const appointments: any[] = []
for (let d = -6; d <= 6; d++) {
  const past = d < 0
  const plan: [number, number, number, string][] = [[9, 0, 0, ''], [10, 0, 2, ''], [11, 30, 1, 't2'], [13, 0, 0, ''], [15, 0, 3, 't2'], [16, 0, 2, ''], [17, 30, 0, 't2']]
  plan.forEach(([h, m, s, st], i) => {
    if ((d + i) % 4 === 3 && d !== 0) return
    const status = past ? (i === 2 && d === -2 ? 'no_asistio' : 'completada') : d === 0 && h < now.getHours() ? 'completada' : (d === 1 && i === 0) || (d === 2 && i === 3) ? 'pendiente' : 'confirmada'
    appointments.push(appt(d, h, m, s, status, st || 't1', i === 4 ? 'manual' : 'web'))
  })
}
appointments.sort((a, b) => a.starts_at.localeCompare(b.starts_at))

const dayKey = (o: number) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + o); return d.toISOString().slice(0, 10) }

const rpcs: Record<string, any> = {
  get_my_business_status: { status: 'activo', effective_plan: 'plus', plan: 'plus', trial_ends_at: business.trial_ends_at, paid_until: business.paid_until, code: business.code },
  get_my_progress: { web_total: 128, web_real: 96, bookings: 214, revenue: 6120, push_on: true, visits_7d: 342 },
  is_platform_admin: false,
  get_my_survey: null,
  get_my_referrals: [],
  get_available_slots: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30'].map((slot) => ({ slot, available: ['12:00', '12:30', '14:00', '18:00', '18:30'].includes(slot) })),
  owner_customers: people.map((name, i) => ({ phone: `1305555${1001 + i}`, name, email: null, bookings: 12 - i, visits: 10 - i, no_shows: i % 4 === 0 ? 1 : 0, cancelled: i % 5 === 0 ? 1 : 0, spent: (10 - i) * 27, first_at: iso(-80 + i * 5, 10), last_visit: iso(-2 - i, 11), next_at: i < 4 ? iso(1 + i, 10) : null })),
  owner_stats: {
    summary: { bookings: 186, done: 158, upcoming: 21, cancelled: 5, no_shows: 2, revenue: 4870, expected: 640, web: 141, manual: 45, customers: 97, new_customers: 23, expenses: 1150, tips: 210, owed: 0, owed_count: 0, by_method: { efectivo: 2100, transferencia: 2600, otro: 170, sin_apuntar: 0 }, other_income: 0 },
    by_day: Array.from({ length: 30 }, (_, i) => ({ day: dayKey(i - 29), bookings: 4 + ((i * 7) % 5), revenue: 120 + ((i * 53) % 110), expenses: i % 7 === 0 ? 160 : 0 })),
    expenses_by_category: [{ category: 'Alquiler', total: 700 }, { category: 'Productos', total: 300 }, { category: 'Luz', total: 150 }],
    top_services: [{ name: 'Corte', count: 82, revenue: 2050 }, { name: 'Corte y barba', count: 51, revenue: 1785 }, { name: 'Barba', count: 38, revenue: 570 }],
    by_weekday: [3, 28, 30, 33, 36, 41, 15],
    by_hour: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((hour, i) => ({ hour, count: [12, 18, 20, 9, 14, 16, 22, 25, 30, 20][i] })),
  },
}

const tables: Record<string, any[]> = {
  businesses: [business], services, staff, appointments,
  schedule_days: [0, 1, 2, 3, 4, 5, 6].map((w) => ({ business_id: BIZ, weekday: w, is_open: w !== 0, slots: ['09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '16:00', '17:00', '18:00'] })),
  reviews: [
    { id: 'r1', business_id: BIZ, customer_name: 'Carlos R.', rating: 5, comment: 'El mejor corte de la zona.', created_at: iso(-3, 12), visible: true },
    { id: 'r2', business_id: BIZ, customer_name: 'Luis T.', rating: 5, comment: 'Reservar fue facilísimo.', created_at: iso(-6, 12), visible: true },
  ],
}

function builder(table: string) {
  let rows = [...(tables[table] || [])]
  let write = false
  const filt = (fn: (r: any) => boolean) => { rows = rows.filter(fn); return q }
  const q: any = {
    select: () => q, order: () => q, limit: (k: number) => { rows = rows.slice(0, k); return q }, range: () => q,
    eq: (c: string, v: any) => filt((r) => r[c] === undefined || r[c] === v), neq: () => q,
    gte: (c: string, v: any) => filt((r) => r[c] === undefined || r[c] >= v), gt: (c: string, v: any) => filt((r) => r[c] === undefined || r[c] > v),
    lt: (c: string, v: any) => filt((r) => r[c] === undefined || r[c] < v), lte: (c: string, v: any) => filt((r) => r[c] === undefined || r[c] <= v),
    in: (c: string, v: any[]) => filt((r) => r[c] === undefined || v.includes(r[c])), is: () => q, not: () => q, or: () => q, ilike: () => q, filter: () => q, match: () => q, contains: () => q,
    insert: () => { write = true; return q }, update: () => { write = true; return q }, upsert: () => { write = true; return q }, delete: () => { write = true; return q },
    single: () => Promise.resolve({ data: write ? null : rows[0] ?? null, error: null }),
    maybeSingle: () => Promise.resolve({ data: write ? null : rows[0] ?? null, error: null }),
    then: (res: any, rej: any) => Promise.resolve({ data: write ? null : rows, error: null, count: rows.length }).then(res, rej),
  }
  return q
}

// Sin sesión al abrir; «Entrar» con cualquier correo y contraseña abre el panel de ejemplo
let session: any = null
const listeners = new Set<(e: string, s: any) => void>()
const setSession = (s: any) => { session = s; listeners.forEach((fn) => fn(s ? 'SIGNED_IN' : 'SIGNED_OUT', s)) }

export const supabase: any = {
  from: builder,
  rpc: (name: string) => {
    const data = rpcs[name] ?? null
    const p: any = Promise.resolve({ data, error: null })
    p.single = () => p
    p.maybeSingle = () => p
    return p
  },
  auth: {
    getSession: () => Promise.resolve({ data: { session } }),
    getUser: () => Promise.resolve({ data: { user: session?.user ?? null } }),
    onAuthStateChange: (fn: any) => { listeners.add(fn); return { data: { subscription: { unsubscribe() { listeners.delete(fn) } } } } },
    signInWithPassword: ({ email }: any) => { setSession({ user: { id: 'u1', email: email || 'leo@ejemplo.com' }, access_token: 'demo' }); return Promise.resolve({ data: {}, error: null }) },
    signUp: () => Promise.resolve({ data: {}, error: null }),
    resetPasswordForEmail: () => Promise.resolve({ data: {}, error: null }),
    updateUser: () => Promise.resolve({ data: {}, error: null }),
    signOut: () => { setSession(null); return Promise.resolve({ error: null }) },
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), upload: () => Promise.resolve({ error: null }), remove: () => Promise.resolve({ error: null }), createSignedUrl: () => Promise.resolve({ data: null, error: null }) }) },
  functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
  channel: () => ({ on() { return this }, subscribe() { return this }, unsubscribe() {} }),
  removeChannel: () => {},
}
