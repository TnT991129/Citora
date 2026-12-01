// Cobro real de cada cita (columnas paid_amount, tip, pay_method y paid_at de appointments, ver
// schema.sql). Sin apuntar se da por cobrado el total, como antes de existir el cobro.
import type { Appointment, InvestmentsSummary, PayMethod } from './types'
import { t } from './i18n'

export const PAY_METHODS: { id: PayMethod; label: string }[] = [
  { id: 'efectivo', label: t('Efectivo') },
  { id: 'transferencia', label: t('Transferencia') },
  { id: 'otro', label: t('Otro') },
]

export function payMethodLabel(m: PayMethod | null | undefined): string {
  return PAY_METHODS.find((x) => x.id === m)?.label || t('Otro')
}

type Paid = Pick<Appointment, 'total' | 'paid_amount'>

/** Si el dueño ya apuntó el cobro de esta cita */
export function hasPayment(a: Paid): boolean {
  return a.paid_amount !== null && a.paid_amount !== undefined
}

/** Lo que cuenta como cobrado: lo apuntado o, si no se apuntó, el total */
export function charged(a: Paid): number {
  return hasPayment(a) ? Number(a.paid_amount) : Number(a.total)
}

/** Lo que el cliente aún debe de esta cita (0 si no debe nada o si no se apuntó el cobro) */
export function owed(a: Paid): number {
  if (!hasPayment(a)) return 0
  return Math.max(0, Math.round((Number(a.total) - Number(a.paid_amount)) * 100) / 100)
}

/** Convierte lo escrito en el formulario a un importe válido (o null si no lo es) */
export function parseAmount(s: string): number | null {
  const v = Number(s.replace(',', '.'))
  if (s.trim() === '' || !Number.isFinite(v) || v < 0) return null
  return Math.round(v * 100) / 100
}

/** Inversiones: cuánto lleva recuperado (0 a 100) y en cuántos meses termina de recuperarlo al
 * ritmo de ganancia de los últimos meses (null si ya lo recuperó o si no está ganando) */
export function payback(s: Pick<InvestmentsSummary, 'invested' | 'recovered' | 'monthly'>): { percent: number; months: number | null } {
  const invested = Number(s.invested)
  const recovered = Number(s.recovered)
  if (invested <= 0) return { percent: 0, months: null }
  const percent = Math.min(100, Math.floor((recovered / invested) * 100))
  const left = invested - recovered
  const monthly = Number(s.monthly)
  return { percent, months: left > 0 && monthly > 0 ? Math.ceil(left / monthly) : null }
}

export interface CashSummary {
  /** Lo que entró, por forma de pago (citas e ingresos extra). sin_apuntar: citas hechas sin cobro apuntado */
  efectivo: number
  transferencia: number
  otro: number
  sin_apuntar: number
  /** Todo lo que entró (sin propinas) */
  income: number
  tips: number
  /** Lo que quedaron debiendo las citas del día */
  owed: number
  expenses: number
  /** Lo que entró menos lo gastado */
  balance: number
  /** Citas hechas ese día */
  done: number
}

type CashAppt = Pick<Appointment, 'status' | 'ends_at' | 'total' | 'paid_amount' | 'pay_method' | 'tip'>
type CashEntry = { amount: number | string; pay_method?: PayMethod | null }

/** Cierre de caja de un día: lo cobrado en las citas hechas, los ingresos extra y los gastos */
export function cashSummary(appts: CashAppt[], incomes: CashEntry[], expenses: CashEntry[], now = Date.now()): CashSummary {
  const r: CashSummary = { efectivo: 0, transferencia: 0, otro: 0, sin_apuntar: 0, income: 0, tips: 0, owed: 0, expenses: 0, balance: 0, done: 0 }
  const add = (method: PayMethod | null | undefined, amount: number) => {
    r[method === 'efectivo' || method === 'transferencia' ? method : 'otro'] += amount
  }
  for (const a of appts) {
    const done = a.status === 'completada' || ((a.status === 'pendiente' || a.status === 'confirmada') && new Date(a.ends_at).getTime() < now)
    if (!done) continue
    r.done++
    r.tips += Number(a.tip || 0)
    r.owed += owed(a)
    if (!hasPayment(a)) r.sin_apuntar += Number(a.total)
    else if (Number(a.paid_amount) > 0) add(a.pay_method, Number(a.paid_amount))
  }
  for (const e of incomes) add(e.pay_method, Number(e.amount))
  r.expenses = expenses.reduce((s, e) => s + Number(e.amount), 0)
  r.income = r.efectivo + r.transferencia + r.otro + r.sin_apuntar
  r.balance = r.income - r.expenses
  return r
}

const dayNum = (key: string) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000
const keyOf = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10)

/** El periodo con el que comparar: los mismos días justo antes. Con "month", los mismos días del mes
 * anterior (del 1 al 15 de mayo → del 1 al 15 de abril; si el mes anterior es más corto, hasta su fin). */
export function previousRange(from: string, to: string, month = false): [string, string] {
  const len = dayNum(to) - dayNum(from)
  if (!month) return [keyOf(dayNum(from) - len - 1), keyOf(dayNum(from) - 1)]
  const y = +from.slice(0, 4)
  const m = +from.slice(5, 7)
  const prevFirst = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`
  const prevLast = dayNum(from.slice(0, 8) + '01') - 1
  return [prevFirst, keyOf(Math.min(dayNum(prevFirst) + len, prevLast))]
}

/** Cuánto cambió en % (null si antes era 0: no se puede comparar) */
export function pctChange(now: number, before: number): number | null {
  if (!before) return null
  return Math.round(((now - before) / Math.abs(before)) * 100)
}
