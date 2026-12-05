import { useState } from 'react'
import { Alert, Button } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { download, num, toCsv, type Cell } from '../../lib/csv'
import { dateKey, timeOf, todayKey } from '../../lib/format'
import { charged, hasPayment, owed, payMethodLabel } from '../../lib/payment'
import { supabase } from '../../lib/supabase'
import type { Appointment, Business, CustomerSummary, Investment, MoneyEntry, Service } from '../../lib/types'
import { usePanel } from './context'
import { Locked, useModule } from './Locked'
import { t } from '../../lib/i18n'

const STATUS: Record<string, string> = {
  pendiente: t('Pendiente'), confirmada: t('Confirmada'), completada: t('Completada'), no_asistio: t('No vino'), cancelada: t('Cancelada'),
}

/** Todas las filas de una tabla del negocio (de 1000 en 1000) */
async function allRows<T>(table: 'incomes' | 'expenses' | 'investments'): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order('day').range(from, from + 999)
    if (error) throw error
    out.push(...((data as T[]) || []))
    if (!data || data.length < 1000) return out
  }
}

const isDone = (a: Appointment, now: number) =>
  a.status === 'completada' || ((a.status === 'pendiente' || a.status === 'confirmada') && new Date(a.ends_at).getTime() < now)

/** Todo el dinero en una sola lista por fecha: lo cobrado en citas, ingresos extra, gastos e inversiones */
function moneyCsv(appts: Appointment[], incomes: MoneyEntry[], expenses: MoneyEntry[], investments: Investment[], b: Business): string {
  const now = Date.now()
  const rows: { day: string; cells: Cell[] }[] = []
  for (const a of appts) {
    if (!isDone(a, now)) continue
    const day = dateKey(a.starts_at, b.timezone)
    const what = `${a.customer_name} · ${(a.appointment_services || []).map((s) => s.name).join(', ')}`
    const method = hasPayment(a) ? (Number(a.paid_amount) > 0 ? payMethodLabel(a.pay_method) : t('Aún no ha pagado')) : t('Sin apuntar')
    rows.push({ day, cells: [day, t('Cita'), what, method, num(charged(a)), num(a.tip), num(owed(a)), ''] })
  }
  for (const e of incomes) rows.push({ day: e.day, cells: [e.day, t('Ingreso extra'), e.category, e.pay_method ? payMethodLabel(e.pay_method) : '', num(e.amount), '', '', e.note] })
  for (const e of expenses) rows.push({ day: e.day, cells: [e.day, e.recurring_id ? t('Gasto fijo') : t('Gasto'), e.category, '', num(-Number(e.amount)), '', '', e.note] })
  for (const e of investments) rows.push({ day: e.day, cells: [e.day, t('Inversión'), e.name, '', num(-Number(e.amount)), '', '', e.note] })
  rows.sort((x, y) => x.day.localeCompare(y.day))
  return toCsv([
    [t('Fecha'), t('Tipo'), t('Concepto'), t('Forma de pago'), t('Importe'), t('Propina'), t('Debe'), t('Nota')],
    ...rows.map((r) => r.cells),
  ])
}

async function allAppointments(): Promise<Appointment[]> {
  const out: Appointment[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('appointments')
      .select('*, appointment_services(name, price, duration_min)')
      .order('starts_at')
      .range(from, from + 999)
    if (error) throw error
    out.push(...((data as Appointment[]) || []))
    if (!data || data.length < 1000) return out
  }
}

function appointmentsCsv(list: Appointment[], b: Business): string {
  return toCsv([
    [t('Fecha'), t('Hora'), t('Cliente'), t('Teléfono'), t('Correo'), t('Servicios'), t('Total'), t('Descuento'), t('Cupón'), t('Cobrado'), t('Forma de pago'), t('Propina'), t('Debe'), t('Estado'), t('Origen'), t('Nota del cliente'), t('Nota interna'), t('Reservada el')],
    ...list.map((a) => [
      dateKey(a.starts_at, b.timezone), timeOf(a.starts_at, b.timezone), a.customer_name, a.customer_phone, a.customer_email || '',
      (a.appointment_services || []).map((s) => s.name).join(', '), num(a.total), num(a.discount), a.discount_code,
      hasPayment(a) ? num(a.paid_amount) : '', a.pay_method ? payMethodLabel(a.pay_method) : '', num(a.tip), num(owed(a)),
      STATUS[a.status] || a.status, a.source === 'web' ? 'Web' : 'Manual', a.customer_note, a.internal_note,
      dateKey(a.created_at, b.timezone),
    ]),
  ])
}

function customersCsv(list: Appointment[], notes: CustomerSummary[] | null, tz: string): string {
  // Se calcula desde las citas, así funciona aunque el plan no incluya la ficha de clientes
  const map = new Map<string, { name: string; visits: number; bookings: number; spent: number; first: string; last: string }>()
  const now = Date.now()
  for (const a of list) {
    if (!a.customer_phone) continue
    const c = map.get(a.customer_phone) || { name: a.customer_name, visits: 0, bookings: 0, spent: 0, first: a.starts_at, last: a.starts_at }
    c.name = a.customer_name
    if (a.status !== 'cancelada') c.bookings++
    const done = a.status === 'completada' || ((a.status === 'pendiente' || a.status === 'confirmada') && new Date(a.ends_at).getTime() < now)
    if (done) {
      c.visits++
      c.spent += charged(a)
    }
    if (a.starts_at < c.first) c.first = a.starts_at
    if (a.starts_at > c.last) c.last = a.starts_at
    map.set(a.customer_phone, c)
  }
  const extra = new Map((notes || []).map((n) => [n.phone, n]))
  return toCsv([
    [t('Nombre'), t('Teléfono'), t('Visitas'), t('Reservas'), t('Gastado'), t('Primera cita'), t('Última cita'), t('Etiquetas'), t('Notas')],
    ...[...map.entries()].map(([phone, c]) => [
      c.name, phone, c.visits, c.bookings, num(c.spent), dateKey(c.first, tz), dateKey(c.last, tz),
      extra.get(phone)?.tags.join(', '), extra.get(phone)?.note,
    ]),
  ])
}

function servicesCsv(list: Service[]): string {
  return toCsv([
    [t('Servicio'), t('Descripción'), t('Precio'), t('Duración (min)'), t('Activo')],
    ...list.map((s) => [s.name, s.description, num(s.price), s.duration_min, s.active ? t('Sí') : t('No')]),
  ])
}

export default function Backup() {
  const allowed = useModule('respaldo')
  const hasCustomers = useModule('clientes')
  const { business, services } = usePanel()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  if (!allowed) return <Locked module="respaldo" />

  const stamp = `${business.slug}-${todayKey(business.timezone)}`

  const run = async (what: 'citas' | 'clientes' | 'servicios' | 'dinero' | 'todo') => {
    setBusy(what)
    setError(null)
    setDone(null)
    try {
      const needAppts = what !== 'servicios'
      const withMoney = what === 'dinero' || what === 'todo'
      const appts = needAppts ? await allAppointments() : []
      let notes: CustomerSummary[] | null = null
      if ((what === 'clientes' || what === 'todo') && hasCustomers) {
        const { data } = await supabase.rpc('owner_customers')
        notes = (data as CustomerSummary[]) || null
      }
      if (what === 'citas' || what === 'todo') download(`citas-${stamp}.csv`, appointmentsCsv(appts, business))
      if (what === 'clientes' || what === 'todo') download(`clientes-${stamp}.csv`, customersCsv(appts, notes, business.timezone))
      if (what === 'servicios' || what === 'todo') download(`servicios-${stamp}.csv`, servicesCsv(services))
      if (withMoney) {
        const [incomes, expenses, investments] = await Promise.all([
          allRows<MoneyEntry>('incomes'), allRows<MoneyEntry>('expenses'), allRows<Investment>('investments'),
        ])
        download(`dinero-${stamp}.csv`, moneyCsv(appts, incomes, expenses, investments, business))
      }
      setDone(what === 'todo' ? t('Se descargaron 4 archivos.') : t('Archivo descargado.'))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="max-w-lg space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{t('Respaldo')}</h1>
        <p className="text-slate-600">{t('Descarga una copia de tus datos. Los archivos se abren con Excel o Google Sheets.')}</p>
      </div>
      <section className="card space-y-3">
        <Item title={t('Citas')} desc={t('Todas tus citas, con servicios, importes y estado.')} onClick={() => run('citas')} loading={busy === 'citas'} />
        <Item title={t('Clientes')} desc={t('Cada cliente con sus visitas y lo que ha gastado.')} onClick={() => run('clientes')} loading={busy === 'clientes'} />
        <Item title={t('Servicios')} desc={t('Tu lista de servicios y precios.')} onClick={() => run('servicios')} loading={busy === 'servicios'} />
        <Item title={t('Dinero')} desc={t('Lo cobrado en citas, ingresos extra, gastos e inversiones, por fecha.')} onClick={() => run('dinero')} loading={busy === 'dinero'} />
      </section>
      <Button block size="lg" onClick={() => run('todo')} loading={busy === 'todo'}>{t('Descargar todo')}</Button>
      {done && <Alert kind="success">{done}</Alert>}
      {error && <Alert>{error}</Alert>}
      <p className="text-sm text-slate-500">{t('Consejo: haz un respaldo una vez al mes y guárdalo en tu correo o en la nube.')}</p>
    </div>
  )
}

function Item({ title, desc, onClick, loading }: { title: string; desc: string; onClick: () => void; loading: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-slate-500">{desc}</p>
      </div>
      <Button size="sm" variant="secondary" onClick={onClick} loading={loading}>{t('Descargar')}</Button>
    </div>
  )
}
