// Caja del día: lo que entró ese día (citas hechas e ingresos extra) separado por forma de pago, lo
// gastado y el balance, para cuadrar con lo que hay en la caja al cerrar (ver cashSummary).
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, LinkButton, PageLoader } from '../../components/ui'
import { fetchAppointments } from '../../lib/appointments'
import { errorMessage } from '../../lib/errors'
import { addDays, dayTitle, money, timeOf, todayKey } from '../../lib/format'
import { cashSummary, charged, hasPayment, payMethodLabel } from '../../lib/payment'
import { supabase } from '../../lib/supabase'
import type { Appointment, MoneyEntry } from '../../lib/types'
import { shareLink } from '../../lib/whatsapp'
import { AppointmentModal } from './AppointmentModal'
import { usePanel } from './context'
import { Locked, useModule } from './Locked'
import { t } from '../../lib/i18n'

type Data = { appts: Appointment[]; incomes: MoneyEntry[]; expenses: MoneyEntry[] }

export default function CashDay() {
  const allowed = useModule('finanzas')
  const { business, link } = usePanel()
  const today = todayKey(business.timezone)
  const [day, setDay] = useState(today)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<Appointment | null>(null)
  const cur = (n: number) => money(n, business.currency)

  const load = useCallback(async () => {
    setError(null)
    try {
      // Los gastos fijos que ya tocan, apuntados antes de mirar
      await supabase.rpc('owner_apply_recurring').then(() => {}, () => {})
      const [appts, inc, exp] = await Promise.all([
        fetchAppointments(business, day, day),
        supabase.from('incomes').select('*').eq('day', day).order('created_at'),
        supabase.from('expenses').select('*').eq('day', day).order('created_at'),
      ])
      if (inc.error) throw inc.error
      if (exp.error) throw exp.error
      setData({ appts, incomes: (inc.data as MoneyEntry[]) || [], expenses: (exp.data as MoneyEntry[]) || [] })
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [business, day])

  useEffect(() => {
    if (!allowed) return
    setData(null)
    load()
  }, [allowed, load])

  if (!allowed) return <Locked module="finanzas" />

  const s = data ? cashSummary(data.appts, data.incomes, data.expenses) : null
  const now = Date.now()
  const doneAppts = (data?.appts || []).filter((a) =>
    a.status === 'completada' || ((a.status === 'pendiente' || a.status === 'confirmada') && new Date(a.ends_at).getTime() < now))

  const methods = s ? [
    { label: t('Efectivo'), value: s.efectivo },
    { label: t('Transferencia'), value: s.transferencia },
    { label: t('Otro'), value: s.otro },
    { label: t('Sin apuntar'), value: s.sin_apuntar },
  ].filter((m) => m.value > 0) : []

  const summaryText = s ? [
    `${business.name} · ${t('Caja del {day}', { day: dayTitle(day) })}`,
    ...methods.map((m) => `${m.label}: ${cur(m.value)}`),
    `${t('Total entrado')}: ${cur(s.income)}`,
    s.expenses ? `${t('Gastos')}: -${cur(s.expenses)}` : '',
    `${t('Balance del día')}: ${cur(s.balance)}`,
    s.tips ? `${t('Propinas')}: ${cur(s.tips)}` : '',
    s.owed ? `${t('Quedaron debiendo')}: ${cur(s.owed)}` : '',
  ].filter(Boolean).join('\n') : ''

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{t('Caja del día')}</h1>
        <p className="text-sm text-slate-500">{t('Lo que entró y salió en el día, para cuadrar con lo que tienes en la caja.')}</p>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
        <button onClick={() => setDay(addDays(day, -1))} className="rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label={t('Día anterior')}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <span className="font-semibold capitalize">{day === today ? t('Hoy') : dayTitle(day)}</span>
        <button onClick={() => setDay(addDays(day, 1))} disabled={day >= today} className="rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30" aria-label={t('Día siguiente')}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </div>

      {error && <Alert>{error}</Alert>}
      {!data && !error && <PageLoader />}
      {s && data && (
        <>
          <section className="card space-y-3">
            <div>
              <p className="text-sm text-slate-500">{t('Total entrado')}</p>
              <p className="text-3xl font-extrabold">{cur(s.income)}</p>
            </div>
            {methods.length > 0 && (
              <ul className="space-y-1 text-sm">
                {methods.map((m) => (
                  <li key={m.label} className="flex justify-between gap-3">
                    <span className="text-slate-600">{m.label}</span>
                    <span className="font-semibold">{cur(m.value)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-1 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-slate-600">{t('Gastos')}</span>
                <span className="font-semibold">{s.expenses ? `-${cur(s.expenses)}` : cur(0)}</span>
              </div>
              <div className="flex justify-between gap-3 text-base">
                <span className="font-bold">{t('Balance del día')}</span>
                <span className={`font-extrabold ${s.balance < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{cur(s.balance)}</span>
              </div>
              {s.tips > 0 && (
                <div className="flex justify-between gap-3 text-slate-600">
                  <span>{t('Propinas (aparte)')}</span>
                  <span className="font-semibold">{cur(s.tips)}</span>
                </div>
              )}
              {s.owed > 0 && (
                <div className="flex justify-between gap-3 text-amber-800">
                  <span>{t('Quedaron debiendo')}</span>
                  <span className="font-semibold">{cur(s.owed)}</span>
                </div>
              )}
            </div>
            {s.sin_apuntar > 0 && (
              <p className="text-xs text-slate-500">{t('«Sin apuntar» son citas hechas sin el cobro apuntado: se cuenta su total. Tócalas abajo para apuntar cómo te pagaron.')}</p>
            )}
            <LinkButton href={shareLink(summaryText)} variant="whatsapp" size="sm" newTab>{t('Enviar el resumen por WhatsApp')}</LinkButton>
          </section>

          <section className="card">
            <h2 className="font-bold">{t('Movimientos')}</h2>
            {doneAppts.length + data.incomes.length + data.expenses.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">{t('Nada este día.')}</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 text-sm">
                {doneAppts.map((a) => (
                  <li key={a.id}>
                    <button onClick={() => setOpen(a)} className="flex w-full items-center justify-between gap-3 py-2 text-left">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{timeOf(a.starts_at, business.timezone, true)} · {a.customer_name}</span>
                        <span className="block text-xs text-slate-500">
                          {hasPayment(a) ? (Number(a.paid_amount) > 0 ? payMethodLabel(a.pay_method) : t('Aún no ha pagado')) : t('Sin apuntar')}
                        </span>
                      </span>
                      <span className="shrink-0 font-bold">{cur(charged(a))}</span>
                    </button>
                  </li>
                ))}
                {data.incomes.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{e.category}</span>
                      <span className="block text-xs text-slate-500">{t('Ingreso extra')}{e.pay_method ? ` · ${payMethodLabel(e.pay_method)}` : ''}</span>
                    </span>
                    <span className="shrink-0 font-bold">{cur(Number(e.amount))}</span>
                  </li>
                ))}
                {data.expenses.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{e.category}</span>
                      <span className="block text-xs text-slate-500">{t('Gasto')}{e.note ? ` · ${e.note}` : ''}</span>
                    </span>
                    <span className="shrink-0 font-bold text-red-600">-{cur(Number(e.amount))}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-500">
              <Link to={link('ingresos')} className="font-semibold text-brand">{t('+ Ingreso extra')}</Link>
              {' · '}
              <Link to={link('gastos')} className="font-semibold text-brand">{t('+ Gasto')}</Link>
            </p>
          </section>
        </>
      )}

      {open && (
        <AppointmentModal
          appointment={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null)
            load()
          }}
        />
      )}
    </div>
  )
}
