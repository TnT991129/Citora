// Lista de apuntes de dinero por meses, con su total y el reparto por categoría: la usan Gastos
// (tabla expenses) e Ingresos extra (tabla incomes, que además guarda cómo se cobró).
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Alert, Button, Empty, Field, Modal, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { addDays, dayTitle, money, MONTHS, todayKey } from '../../lib/format'
import { PAY_METHODS, payMethodLabel } from '../../lib/payment'
import { supabase } from '../../lib/supabase'
import type { MoneyEntry, PayMethod } from '../../lib/types'
import { usePanel } from './context'
import { Locked, useModule } from './Locked'
import { t } from '../../lib/i18n'

export interface MoneyLogText {
  title: string
  add: string
  intro: ReactNode
  newTitle: string
  editTitle: string
  empty: string
  emptyHint: string
  notePlaceholder: string
  amountError: string
}

type Editing = { id?: string; day: string; amount: string; category: string; note: string; method: PayMethod }

/** Primer y último día del mes "YYYY-MM" */
function monthRange(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number)
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return [`${month}-01`, addDays(next, -1)]
}

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

export function MoneyLog({ table, categories, text, withMethod = false, beforeLoad, reloadKey = 0, children }: {
  table: 'expenses' | 'incomes'
  categories: string[]
  text: MoneyLogText
  /** Pregunta cómo se cobró (efectivo, transferencia u otro) */
  withMethod?: boolean
  /** Antes de leer la lista (ej. apuntar los gastos fijos que ya tocan). Si falla, se sigue igual. */
  beforeLoad?: () => PromiseLike<unknown>
  /** Cambiarlo vuelve a leer la lista */
  reloadKey?: number
  /** Se muestra debajo de la explicación (ej. los gastos fijos) */
  children?: ReactNode
}) {
  const allowed = useModule('finanzas')
  const { business } = usePanel()
  const today = todayKey(business.timezone)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [list, setList] = useState<MoneyEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [from, to] = monthRange(month)

  const load = useCallback(async () => {
    setError(null)
    if (beforeLoad) await Promise.resolve(beforeLoad()).catch(() => {})
    const { data, error } = await supabase.from(table).select('*').gte('day', from).lte('day', to)
      .order('day', { ascending: false }).order('created_at', { ascending: false })
    if (error) setError(errorMessage(error))
    else setList((data as MoneyEntry[]) || [])
    // reloadKey: para volver a leer cuando cambia algo de fuera (los gastos fijos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, from, to, reloadKey])

  useEffect(() => {
    if (!allowed) return
    setList(null)
    load()
  }, [allowed, load])

  if (!allowed) return <Locked module="finanzas" />

  const total = (list || []).reduce((a, e) => a + Number(e.amount), 0)
  const byCategory = Object.entries(
    (list || []).reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.category]: (acc[e.category] || 0) + Number(e.amount) }), {}),
  ).sort((a, b) => b[1] - a[1])
  const [y, m] = month.split('-').map(Number)

  const open = (e: Editing) => {
    setFormError(null)
    setEditing(e)
  }

  const save = async () => {
    if (!editing) return
    const amount = Number(editing.amount.replace(',', '.'))
    if (!(amount > 0)) return setFormError(text.amountError)
    if (!editing.day) return setFormError(t('Elige la fecha.'))
    setBusy(true)
    setFormError(null)
    const payload = {
      day: editing.day,
      amount: Math.round(amount * 100) / 100,
      category: editing.category.trim() || t('Otros'),
      note: editing.note.trim() || null,
      ...(withMethod ? { pay_method: editing.method } : {}),
    }
    const { error } = editing.id
      ? await supabase.from(table).update(payload).eq('id', editing.id)
      : await supabase.from(table).insert({ ...payload, business_id: business.id })
    setBusy(false)
    if (error) return setFormError(errorMessage(error))
    setEditing(null)
    if (payload.day.slice(0, 7) !== month) setMonth(payload.day.slice(0, 7))
    else load()
  }

  const remove = async () => {
    if (!editing?.id) return
    setBusy(true)
    const { error } = await supabase.from(table).delete().eq('id', editing.id)
    setBusy(false)
    if (error) return setFormError(errorMessage(error))
    setEditing(null)
    load()
  }

  const chip = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${active ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{text.title}</h1>
        <Button size="sm" onClick={() => open({ day: today, amount: '', category: categories[0], note: '', method: 'efectivo' })}>{text.add}</Button>
      </div>
      <p className="text-sm text-slate-500">{text.intro}</p>
      {children}

      <div className="flex items-center justify-between rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
        <button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label={t('Mes anterior')}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <span className="font-semibold capitalize">{MONTHS[m - 1]} {y}</span>
        <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= today.slice(0, 7)} className="rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30" aria-label={t('Mes siguiente')}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </div>

      {error && <Alert>{error}</Alert>}
      {!list && !error && <PageLoader />}
      {list && (
        <>
          <div className="card">
            <p className="text-sm text-slate-500">{t('Total del mes')}</p>
            <p className="text-2xl font-extrabold">{money(total, business.currency)}</p>
            {byCategory.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {byCategory.map(([cat, sum]) => (
                  <li key={cat} className="flex justify-between gap-3">
                    <span className="text-slate-600">{cat}</span>
                    <span className="font-semibold">{money(sum, business.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {list.length === 0 && <Empty title={text.empty}>{text.emptyHint}</Empty>}
          <div className="space-y-2">
            {list.map((e) => (
              <button
                key={e.id}
                onClick={() => open({ id: e.id, day: e.day, amount: String(e.amount), category: e.category, note: e.note || '', method: e.pay_method || 'otro' })}
                className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-slate-200"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-semibold">
                    {e.category}
                    {e.recurring_id && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">{t('Fijo')}</span>}
                  </span>
                  <span className="block truncate text-sm text-slate-500">
                    {dayTitle(e.day)}{withMethod && e.pay_method ? ` · ${payMethodLabel(e.pay_method)}` : ''}{e.note ? ` · ${e.note}` : ''}
                  </span>
                </span>
                <span className="shrink-0 font-bold">{money(e.amount, business.currency)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {editing && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={editing.id ? text.editTitle : text.newTitle}
          footer={
            <div className="flex gap-2">
              {editing.id && <Button variant="danger" onClick={remove} disabled={busy}>{t('Eliminar')}</Button>}
              <Button block onClick={save} loading={busy}>{t('Guardar')}</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('Importe ({currency})', { currency: business.currency })}>
                <input className="input" type="number" min={0} step="any" inputMode="decimal" autoFocus value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} />
              </Field>
              <Field label={t('Fecha')}>
                <input className="input" type="date" max={today} value={editing.day} onChange={(e) => setEditing({ ...editing, day: e.target.value })} />
              </Field>
            </div>
            <div>
              <span className="label">{t('Categoría')}</span>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <button key={c} type="button" onClick={() => setEditing({ ...editing, category: c })} className={chip(editing.category === c)}>{c}</button>
                ))}
              </div>
            </div>
            {withMethod && (
              <div>
                <span className="label">{t('¿Cómo te pagaron?')}</span>
                <div className="flex flex-wrap gap-2">
                  {PAY_METHODS.map((p) => (
                    <button key={p.id} type="button" onClick={() => setEditing({ ...editing, method: p.id })} className={chip(editing.method === p.id)}>{p.label}</button>
                  ))}
                </div>
              </div>
            )}
            <Field label={t('Nota (opcional)')}>
              <input className="input" maxLength={200} placeholder={text.notePlaceholder} value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
            </Field>
            {formError && <Alert>{formError}</Alert>}
          </div>
        </Modal>
      )}
    </div>
  )
}
