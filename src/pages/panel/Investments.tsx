// Inversiones: compras grandes que no son un gasto del mes (un sillón, una secadora, la reforma).
// No restan en la ganancia de Estadísticas: arriba se ve cuánto se ha recuperado ya con lo ganado
// desde la primera y, al ritmo de los últimos 3 meses, cuánto falta (ver owner_investments).
import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Empty, Field, Modal, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { longDate, money, todayKey } from '../../lib/format'
import { payback } from '../../lib/payment'
import { supabase } from '../../lib/supabase'
import type { Investment, InvestmentsSummary } from '../../lib/types'
import { usePanel } from './context'
import { Locked, useModule } from './Locked'
import { t, tn } from '../../lib/i18n'

type Editing = { id?: string; day: string; amount: string; name: string; note: string }

export default function Investments() {
  const allowed = useModule('finanzas')
  const { business } = usePanel()
  const today = todayKey(business.timezone)
  const [list, setList] = useState<Investment[] | null>(null)
  const [summary, setSummary] = useState<InvestmentsSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const cur = (n: number) => money(n, business.currency)

  const load = useCallback(async () => {
    setError(null)
    const [rows, sum] = await Promise.all([
      supabase.from('investments').select('*').order('day', { ascending: false }).order('created_at', { ascending: false }),
      supabase.rpc('owner_investments'),
    ])
    if (rows.error || sum.error) return setError(errorMessage(rows.error || sum.error))
    setList((rows.data as Investment[]) || [])
    setSummary(sum.data as InvestmentsSummary)
  }, [])

  useEffect(() => {
    if (allowed) load()
  }, [allowed, load])

  if (!allowed) return <Locked module="finanzas" />

  const save = async () => {
    if (!editing) return
    const amount = Number(editing.amount.replace(',', '.'))
    if (!editing.name.trim()) return setFormError(t('Escribe qué compraste.'))
    if (!(amount > 0)) return setFormError(t('Escribe cuánto costó.'))
    if (!editing.day) return setFormError(t('Elige la fecha.'))
    setBusy(true)
    setFormError(null)
    const payload = { day: editing.day, amount: Math.round(amount * 100) / 100, name: editing.name.trim(), note: editing.note.trim() || null }
    const { error } = editing.id
      ? await supabase.from('investments').update(payload).eq('id', editing.id)
      : await supabase.from('investments').insert({ ...payload, business_id: business.id })
    setBusy(false)
    if (error) return setFormError(errorMessage(error))
    setEditing(null)
    load()
  }

  const remove = async () => {
    if (!editing?.id) return
    setBusy(true)
    const { error } = await supabase.from('investments').delete().eq('id', editing.id)
    setBusy(false)
    if (error) return setFormError(errorMessage(error))
    setEditing(null)
    load()
  }

  const open = (e: Editing) => {
    setFormError(null)
    setEditing(e)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{t('Inversiones')}</h1>
        <Button size="sm" onClick={() => open({ day: today, amount: '', name: '', note: '' })}>{t('+ Inversión')}</Button>
      </div>
      <p className="text-sm text-slate-500">
        {t('Apunta las compras grandes para tu negocio (un sillón, una secadora, la reforma del local). No cuentan como gasto del mes: aquí ves cuánto has recuperado ya con lo que ganas.')}
      </p>

      {error && <Alert>{error}</Alert>}
      {(!list || !summary) && !error && <PageLoader />}
      {list && summary && (
        <>
          {Number(summary.invested) > 0 && <PaybackCard s={summary} cur={cur} />}
          {list.length === 0 && <Empty title={t('Sin inversiones todavía')}>{t('Añade la primera con «+ Inversión».')}</Empty>}
          <div className="space-y-2">
            {list.map((e) => (
              <button
                key={e.id}
                onClick={() => open({ id: e.id, day: e.day, amount: String(e.amount), name: e.name, note: e.note || '' })}
                className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-slate-200"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{e.name}</span>
                  <span className="block truncate text-sm text-slate-500">{longDate(e.day)}{e.note ? ` · ${e.note}` : ''}</span>
                </span>
                <span className="shrink-0 font-bold">{cur(Number(e.amount))}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {editing && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={editing.id ? t('Editar inversión') : t('Nueva inversión')}
          footer={
            <div className="flex gap-2">
              {editing.id && <Button variant="danger" onClick={remove} disabled={busy}>{t('Eliminar')}</Button>}
              <Button block onClick={save} loading={busy}>{t('Guardar')}</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <Field label={t('¿Qué compraste?')}>
              <input className="input" maxLength={80} autoFocus placeholder={t('Ej. Sillón de barbero')} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('Importe ({currency})', { currency: business.currency })}>
                <input className="input" type="number" min={0} step="any" inputMode="decimal" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} />
              </Field>
              <Field label={t('Fecha')}>
                <input className="input" type="date" max={today} value={editing.day} onChange={(e) => setEditing({ ...editing, day: e.target.value })} />
              </Field>
            </div>
            <Field label={t('Nota (opcional)')}>
              <input className="input" maxLength={200} value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
            </Field>
            {formError && <Alert>{formError}</Alert>}
          </div>
        </Modal>
      )}
    </div>
  )
}

function PaybackCard({ s, cur }: { s: InvestmentsSummary; cur: (n: number) => string }) {
  const { percent, months } = payback(s)
  const done = percent >= 100
  return (
    <section className={`card ring-1 ${done ? 'ring-emerald-200' : 'ring-slate-200'}`}>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{t('Invertido')}</p>
          <p className="text-xl font-extrabold">{cur(Number(s.invested))}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">{t('Recuperado')}</p>
          <p className={`text-xl font-extrabold ${done ? 'text-emerald-700' : ''}`}>{cur(Math.min(Number(s.recovered), Number(s.invested)))}</p>
        </div>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-slate-600">
        {done
          ? t('¡Ya recuperaste todo lo invertido! Desde ahora, lo que ganas es beneficio.')
          : months !== null
            ? tn(months, 'Llevas el {percent}%. Al ritmo de los últimos 3 meses ({monthly} al mes) lo recuperas en 1 mes más.', 'Llevas el {percent}%. Al ritmo de los últimos 3 meses ({monthly} al mes) lo recuperas en {n} meses más.', { percent, monthly: cur(Number(s.monthly)) })
            : t('Llevas el {percent}%. En los últimos 3 meses no hubo ganancia, así que aún no se puede calcular cuándo lo recuperas.', { percent })}
      </p>
      {s.since && <p className="mt-1 text-xs text-slate-400">{t('Se cuenta la ganancia desde tu primera inversión ({date}): citas e ingresos extra, menos gastos.', { date: longDate(s.since) })}</p>}
    </section>
  )
}
