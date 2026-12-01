// Gastos fijos de cada mes (alquiler, salarios, luz...), dentro de Gastos: se apuntan una vez y la base
// de datos los añade sola a Gastos el día del mes que toca (ver _apply_recurring_expenses en schema.sql).
import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Field, Modal } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { money, todayKey } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import type { RecurringExpense } from '../../lib/types'
import { usePanel } from './context'
import { t } from '../../lib/i18n'

type Editing = { id?: string; amount: string; category: string; note: string; day: string; active: boolean }

export function RecurringExpenses({ categories, onChanged }: { categories: string[]; onChanged: () => void }) {
  const { business } = usePanel()
  const [list, setList] = useState<RecurringExpense[]>([])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cur = (n: number) => money(n, business.currency)

  const load = useCallback(async () => {
    const { data } = await supabase.from('recurring_expenses').select('*').order('day_of_month').order('created_at')
    // Si la base de datos aún no tiene los gastos fijos, no se muestra nada
    setList((data as RecurringExpense[]) || [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const save = async () => {
    if (!editing) return
    const amount = Number(editing.amount.replace(',', '.'))
    const day = Number(editing.day)
    if (!(amount > 0)) return setError(t('Escribe el importe del gasto.'))
    if (!Number.isInteger(day) || day < 1 || day > 31) return setError(t('El día del mes tiene que estar entre 1 y 31.'))
    setBusy(true)
    setError(null)
    const payload = {
      amount: Math.round(amount * 100) / 100,
      category: editing.category.trim() || t('Otros'),
      note: editing.note.trim() || null,
      day_of_month: day,
      active: editing.active,
    }
    const { error } = editing.id
      ? await supabase.from('recurring_expenses').update(payload).eq('id', editing.id)
      // Empieza este mes: si el día ya pasó, se apunta ya el de este mes
      : await supabase.from('recurring_expenses').insert({ ...payload, business_id: business.id, start_month: todayKey(business.timezone).slice(0, 8) + '01' })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setEditing(null)
    await load()
    onChanged()
  }

  const remove = async () => {
    if (!editing?.id) return
    setBusy(true)
    const { error } = await supabase.from('recurring_expenses').delete().eq('id', editing.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setEditing(null)
    await load()
    onChanged()
  }

  const open = (e: Editing) => {
    setError(null)
    setEditing(e)
  }

  const chip = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${active ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`
  const monthly = list.filter((r) => r.active).reduce((a, r) => a + Number(r.amount), 0)

  return (
    <section className="card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{t('Gastos fijos cada mes')}</h2>
          <p className="text-sm text-slate-500">
            {list.length
              ? t('{amount} al mes. Se apuntan solos el día que toca.', { amount: cur(monthly) })
              : t('Alquiler, salarios, luz… Apúntalos una vez y se añaden solos cada mes.')}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => open({ amount: '', category: categories[0], note: '', day: '1', active: true })}>{t('+ Fijo')}</Button>
      </div>
      {list.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100">
          {list.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => open({ id: r.id, amount: String(r.amount), category: r.category, note: r.note || '', day: String(r.day_of_month), active: r.active })}
                className={`flex w-full items-center justify-between gap-3 py-2 text-left ${r.active ? '' : 'opacity-50'}`}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.category}{r.note ? ` · ${r.note}` : ''}</span>
                  <span className="block text-xs text-slate-500">{r.active ? t('El día {day} de cada mes', { day: r.day_of_month }) : t('En pausa')}</span>
                </span>
                <span className="shrink-0 font-bold">{cur(Number(r.amount))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={editing.id ? t('Editar gasto fijo') : t('Nuevo gasto fijo')}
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
              <Field label={t('Día del mes')}>
                <input className="input" type="number" min={1} max={31} inputMode="numeric" value={editing.day} onChange={(e) => setEditing({ ...editing, day: e.target.value })} />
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
            <Field label={t('Nota (opcional)')}>
              <input className="input" maxLength={200} placeholder={t('Ej. Alquiler del local')} value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
            </Field>
            {editing.id && (
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />
                {t('Activo (si lo quitas, deja de apuntarse cada mes)')}
              </label>
            )}
            <p className="text-xs text-slate-500">{t('Si el mes tiene menos días, se apunta el último. Lo ya apuntado en meses anteriores no cambia.')}</p>
            {error && <Alert>{error}</Alert>}
          </div>
        </Modal>
      )}
    </section>
  )
}
