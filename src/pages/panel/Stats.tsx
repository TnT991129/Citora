import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart, RankBars } from '../../components/BarChart'
import { Alert, BusinessAvatar, Button, Field, LoadError, Modal, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { addDays, dateKey, dayTitle, money, shortDate, time12, todayKey, WEEKDAYS, WEEKDAYS_SHORT } from '../../lib/format'
import { hasModule } from '../../lib/plans'
import { owed, parseAmount, pctChange, previousRange } from '../../lib/payment'
import { supabase } from '../../lib/supabase'
import type { Appointment, OwnerStats, StaffStats } from '../../lib/types'
import { AppointmentModal } from './AppointmentModal'
import { usePanel } from './context'
import { Locked, useModule } from './Locked'
import { t as tx, tn } from '../../lib/i18n'

type Range = '7' | '30' | '90' | 'mes' | '365'
const RANGES: { key: Range; label: string }[] = [
  { key: '7', label: tx('7 días') },
  { key: '30', label: tx('30 días') },
  { key: 'mes', label: tx('Este mes') },
  { key: '90', label: tx('90 días') },
  { key: '365', label: tx('12 meses') },
]

function rangeDates(r: Range, today: string): [string, string] {
  if (r === 'mes') return [today.slice(0, 8) + '01', today]
  return [addDays(today, -(Number(r) - 1)), today]
}

export default function Stats() {
  const allowed = useModule('finanzas')
  const { business, link } = usePanel()
  const [range, setRange] = useState<Range>('30')
  const [s, setS] = useState<OwnerStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const today = todayKey(business.timezone)
  const [from, to] = rangeDates(range, today)

  const [reload, setReload] = useState(0)
  // El periodo anterior, para comparar (si falla, simplemente no se compara)
  const [prevFrom, prevTo] = previousRange(from, to, range === 'mes')
  const [prev, setPrev] = useState<OwnerStats | null>(null)

  useEffect(() => {
    if (!allowed) return
    setS(null)
    setPrev(null)
    setError(null)
    supabase.rpc('owner_stats', { p_from: from, p_to: to }).then(({ data, error }) => (error ? setError(errorMessage(error)) : setS(data as OwnerStats)))
    supabase.rpc('owner_stats', { p_from: prevFrom, p_to: prevTo }).then(({ data }) => setPrev((data as OwnerStats) || null))
  }, [allowed, from, to, prevFrom, prevTo, reload])

  if (!allowed) return <Locked module="finanzas" />

  const cur = (n: number) => money(n, business.currency)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{tx('Estadísticas')}</h1>
        <p className="text-slate-600">{shortDate(from)} – {shortDate(to)}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {RANGES.map((r) => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${range === r.key ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-300'}`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {error && <LoadError detail={error} onRetry={() => setReload((n) => n + 1)} />}
      {!s && !error && <PageLoader />}
      {s && <MonthGoal cur={cur} reload={reload} />}
      {s && <Debts cur={cur} reload={reload} onChanged={() => setReload((n) => n + 1)} />}
      {s && <StatsBody s={s} cur={cur} long={range === '365' || range === '90'} expensesLink={link('gastos')} incomesLink={link('ingresos')} />}
      {s && <ByStaff cur={cur} from={from} to={to} reload={reload} />}
      {s && prev && <Compare s={s} p={prev} cur={cur} label={`${shortDate(prevFrom)} – ${shortDate(prevTo)}`} />}
    </div>
  )
}

/** Lo de cada profesional en el periodo: facturado, clientes, faltas y su comisión */
function ByStaff({ cur, from, to, reload }: { cur: (n: number) => string; from: string; to: string; reload: number }) {
  const { status, staff, link } = usePanel()
  const allowed = hasModule(status.effective_plan, 'empleados') && staff.length > 0
  const [list, setList] = useState<StaffStats[]>([])

  useEffect(() => {
    if (!allowed) return
    let alive = true
    // Una base anterior a la 1.7 no tiene esta función: no sale la sección
    supabase.rpc('owner_staff_stats', { p_from: from, p_to: to }).then(({ data }) => alive && setList((data as StaffStats[] | null) || []))
    return () => {
      alive = false
    }
  }, [allowed, from, to, reload])

  if (!allowed || list.length === 0) return null
  const toPay = list.reduce((a, x) => a + Number(x.commission), 0)
  const withPct = list.some((x) => x.commission_pct != null)
  return (
    <section className="card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">{tx('Por profesional')}</h2>
        {toPay > 0 && <span className="text-sm">{tx('Comisiones:')} <b className="tabular-nums">{cur(toPay)}</b></span>}
      </div>
      <ul className="mt-2 divide-y divide-slate-100">
        {list.map((x) => (
          <li key={x.id || 'dueno'} className="py-3">
            <div className="flex items-center gap-3">
              <BusinessAvatar name={x.name || tx('Tú')} logo={x.photo_url} size={36} />
              <span className="min-w-0 flex-1 truncate font-semibold">{x.name || tx('Tú')}</span>
              <span className="shrink-0 font-extrabold tabular-nums">{cur(Number(x.revenue))}</span>
            </div>
            <p className="mt-1 pl-12 text-sm text-slate-500">
              {tn(x.done, '{n} cita atendida', '{n} citas atendidas')} · {tn(x.customers, '{n} cliente', '{n} clientes')}
              {x.no_shows > 0 && <> · <span className="text-red-600">{tn(x.no_shows, '{n} no vino', '{n} no vinieron')}</span></>}
              {Number(x.tips) > 0 && <> · {tx('{amount} de propinas', { amount: cur(Number(x.tips)) })}</>}
            </p>
            {(x.commission_pct != null || Number(x.commission) > 0) && (
              <p className="mt-1 flex justify-between gap-3 pl-12 text-sm">
                <span className="text-slate-600">{x.commission_changed || x.commission_pct == null ? tx('Comisión (con el % que tenía cada día)') : tx('Comisión del {pct}%', { pct: Number(x.commission_pct) })}</span>
                <b className="tabular-nums text-emerald-700">{cur(Number(x.commission))}</b>
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-slate-500">
        {withPct ? tx('La comisión se calcula sobre lo facturado, sin las propinas.') : <>{tx('¿Pagas por comisión? Pon el % de cada uno en su ficha y aquí verás cuánto pagarle.')} <Link to={link('equipo')} className="font-semibold text-brand">{tx('Ir a Equipo')}</Link></>}
      </p>
    </section>
  )
}

/** Lo que entra (citas + ingresos extra), los gastos y la ganancia de unas estadísticas */
function moneyOf(x: OwnerStats) {
  const income = Number(x.summary.revenue) + Number(x.summary.other_income || 0)
  const expenses = Number(x.summary.expenses || 0)
  return { income, expenses, profit: income - expenses, done: x.summary.done }
}

/** Este periodo frente al anterior (los mismos días justo antes, o del mes pasado) */
function Compare({ s, p, cur, label }: { s: OwnerStats; p: OwnerStats; cur: (n: number) => string; label: string }) {
  const now = moneyOf(s)
  const before = moneyOf(p)
  const rows = [
    { name: tx('Ingresos'), now: now.income, before: before.income, money: true, upIsGood: true },
    { name: tx('Gastos'), now: now.expenses, before: before.expenses, money: true, upIsGood: false },
    { name: tx('Ganancia'), now: now.profit, before: before.profit, money: true, upIsGood: true },
    { name: tx('Citas atendidas'), now: now.done, before: before.done, money: false, upIsGood: true },
  ]
  return (
    <section className="card">
      <h2 className="font-bold">{tx('Comparado con el periodo anterior')}</h2>
      <p className="text-sm text-slate-500">{label}</p>
      <ul className="mt-3 divide-y divide-slate-100 text-sm">
        {rows.map((r) => {
          const pct = pctChange(r.now, r.before)
          const good = pct !== null && pct !== 0 && (pct > 0) === r.upIsGood
          return (
            <li key={r.name} className="flex items-center justify-between gap-3 py-2">
              <span className="text-slate-600">{r.name}</span>
              <span className="text-right">
                <span className="font-semibold">{r.money ? cur(r.now) : r.now}</span>
                <span className="ml-2 text-xs text-slate-400">{tx('antes {v}', { v: r.money ? cur(r.before) : r.before })}</span>
                {pct !== null && pct !== 0 && (
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${good ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                    {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}%
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Meta de ingresos del mes en curso (citas + ingresos extra), con lo que lleva y lo que falta */
function MonthGoal({ cur, reload }: { cur: (n: number) => string; reload: number }) {
  const { business, reloadBusiness } = usePanel()
  const today = todayKey(business.timezone)
  const monthStart = today.slice(0, 8) + '01'
  const [income, setIncome] = useState<number | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const goal = Number(business.monthly_goal || 0)

  useEffect(() => {
    supabase.rpc('owner_stats', { p_from: monthStart, p_to: today }).then(({ data }) => {
      const x = data as OwnerStats | null
      setIncome(x ? moneyOf(x).income : null)
    })
  }, [monthStart, today, reload])

  const save = async (value: number | null) => {
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('businesses').update({ monthly_goal: value }).eq('id', business.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setEditing(null)
    await reloadBusiness()
  }

  const submit = () => {
    const v = parseAmount(editing || '')
    if (!v) return setError(tx('Escribe una meta mayor que 0.'))
    save(v)
  }

  const openEditor = (value: string) => {
    setError(null)
    setEditing(value)
  }

  // Días que quedan del mes, contando hoy
  const [y, m] = today.split('-').map(Number)
  const daysLeft = new Date(Date.UTC(y, m, 0)).getUTCDate() - Number(today.slice(8, 10)) + 1
  const percent = goal && income !== null ? Math.min(100, Math.floor((income / goal) * 100)) : 0
  const left = goal && income !== null ? Math.max(0, goal - income) : 0

  return (
    <>
      {goal > 0 ? (
        <section className="card">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-bold">{tx('Meta del mes')}</h2>
            <button onClick={() => openEditor(String(goal))} className="text-sm font-semibold text-brand">{tx('Cambiar')}</button>
          </div>
          {income === null ? <p className="text-sm text-slate-500">{tx('Cargando…')}</p> : (
            <>
              <p className="mt-1 text-sm text-slate-600">{tx('Llevas {income} de {goal}', { income: cur(income), goal: cur(goal) })}</p>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-2 text-sm font-semibold">
                {left <= 0
                  ? tx('¡Meta cumplida! 🎉')
                  : tn(daysLeft, 'Te faltan {left}. Queda 1 día del mes.', 'Te faltan {left}. Quedan {n} días del mes (unos {perDay} al día).', { left: cur(left), perDay: cur(Math.ceil(left / daysLeft)) })}
              </p>
            </>
          )}
        </section>
      ) : (
        <button onClick={() => openEditor('')} className="card flex w-full items-center justify-between gap-3 text-left">
          <span>
            <span className="block font-bold">{tx('Ponte una meta del mes')}</span>
            <span className="block text-sm text-slate-500">{tx('Cuánto quieres ingresar este mes. Verás lo que llevas y lo que te falta.')}</span>
          </span>
          <span className="text-2xl" aria-hidden>🎯</span>
        </button>
      )}
      {editing !== null && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title={tx('Meta del mes')}
          footer={
            <div className="flex gap-2">
              {goal > 0 && <Button variant="secondary" onClick={() => save(null)} disabled={busy}>{tx('Quitar meta')}</Button>}
              <Button block onClick={submit} loading={busy}>{tx('Guardar')}</Button>
            </div>
          }
        >
          <div className="space-y-3">
            <Field label={tx('Ingresos que quieres conseguir cada mes ({currency})', { currency: business.currency })}>
              <input className="input" type="number" min={0} step="any" inputMode="decimal" autoFocus value={editing} onChange={(e) => setEditing(e.target.value)} />
            </Field>
            <p className="text-xs text-slate-500">{tx('Cuentan las citas y los ingresos extra del mes.')}</p>
            {error && <Alert>{error}</Alert>}
          </div>
        </Modal>
      )}
    </>
  )
}


/** "Te deben": citas completadas en las que se cobró menos del total (de cualquier fecha) */
function Debts({ cur, reload, onChanged }: { cur: (n: number) => string; reload: number; onChanged: () => void }) {
  const { business } = usePanel()
  const [list, setList] = useState<Appointment[]>([])
  const [open, setOpen] = useState<Appointment | null>(null)

  useEffect(() => {
    supabase.from('appointments').select('*, appointment_services(name, price, duration_min)')
      .eq('status', 'completada').not('paid_amount', 'is', null)
      .order('starts_at', { ascending: false }).limit(500)
      // Si la base de datos aún no tiene el cobro, falla en silencio y no se ve nada
      .then(({ data }) => setList(((data as Appointment[]) || []).filter((a) => owed(a) > 0)))
  }, [reload])

  if (list.length === 0) return null
  const total = list.reduce((sum, a) => sum + owed(a), 0)
  return (
    <section className="card ring-1 ring-amber-200">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">{tx('Te deben')}</h2>
        <span className="font-extrabold text-amber-800">{cur(total)}</span>
      </div>
      <p className="text-sm text-slate-500">{tx('Toca una cita para apuntar lo que te pague.')}</p>
      <ul className="mt-2 divide-y divide-slate-100">
        {list.map((a) => (
          <li key={a.id}>
            <button onClick={() => setOpen(a)} className="flex w-full items-center justify-between gap-3 py-2 text-left">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{a.customer_name}</span>
                <span className="block truncate text-xs text-slate-500">{dayTitle(dateKey(a.starts_at, business.timezone))}</span>
              </span>
              <span className="shrink-0 font-bold text-amber-800">{cur(owed(a))}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <AppointmentModal
          appointment={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null)
            onChanged()
          }}
        />
      )}
    </section>
  )
}

function StatsBody({ s, cur, long, expensesLink, incomesLink }: { s: OwnerStats; cur: (n: number) => string; long: boolean; expensesLink: string; incomesLink: string }) {
  const t = s.summary
  // Las estadísticas anteriores a los gastos (o a los ingresos extra) no traen estos campos
  const expenses = Number(t.expenses || 0)
  const other = Number(t.other_income || 0)
  const income = Number(t.revenue) + other
  const profit = income - expenses
  const margin = income > 0 ? Math.round((profit / income) * 100) : null
  const finished = t.done + t.no_shows
  const showRate = finished ? Math.round((t.done / finished) * 100) : null
  const cancelRate = t.bookings + t.cancelled ? Math.round((t.cancelled / (t.bookings + t.cancelled)) * 100) : null
  const avgTicket = t.done ? Number(t.revenue) / t.done : 0
  // Cobros de las citas más ingresos extra. Solo si se apuntó alguna forma de pago (si no, todo
  // sería "Sin apuntar")
  const m = t.by_method
  const om = t.other_income_by_method
  const methods = {
    efectivo: Number(m?.efectivo || 0) + Number(om?.efectivo || 0),
    transferencia: Number(m?.transferencia || 0) + Number(om?.transferencia || 0),
    otro: Number(m?.otro || 0) + Number(om?.otro || 0),
    sin_apuntar: Number(m?.sin_apuntar || 0),
  }
  const showMethods = methods.efectivo + methods.transferencia + methods.otro > 0

  // Con rangos largos se agrupa por semana para que las barras no sean hilos
  const days = s.by_day
  const groups = long ? chunk(days, 7) : days.map((d) => [d])
  const bars = groups.map((g) => {
    const bookings = g.reduce((a, d) => a + d.bookings, 0)
    const revenue = g.reduce((a, d) => a + Number(d.revenue) + Number(d.other_income || 0), 0)
    const spent = g.reduce((a, d) => a + Number(d.expenses || 0), 0)
    const label = shortDate(g[0].day).split(' ').slice(1).join(' ')
    const span = g.length > 1 ? `${shortDate(g[0].day)} – ${shortDate(g[g.length - 1].day)}` : dayTitle(g[0].day)
    return { bookings, revenue, spent, label, span }
  })
  const every = Math.ceil(bars.length / 10)

  const weekdayOrder = [1, 2, 3, 4, 5, 6, 0]
  const busiestDay = weekdayOrder.reduce((best, d) => (s.by_weekday[d] > s.by_weekday[best] ? d : best), 1)
  const hours = s.by_hour.length ? range(Math.min(...s.by_hour.map((h) => h.hour)), Math.max(...s.by_hour.map((h) => h.hour))) : []

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={tx('Ingresos de citas')} value={cur(t.revenue)} hint={t.expected > 0 ? tx('+ {cur} por venir', { cur: cur(t.expected) }) : undefined} />
        <Tile label={tx('Ingresos extra')} value={cur(other)} link={incomesLink} hint={other ? undefined : tx('Toca para apuntarlos')} />
        <Tile label={tx('Gastos')} value={cur(expenses)} link={expensesLink} hint={expenses ? undefined : tx('Toca para apuntarlos')} />
        <Tile label={tx('Ganancia')} value={cur(profit)} hint={margin === null ? undefined : tx('{margin}% de lo ingresado', { margin: margin })} tone={profit < 0 ? 'bad' : 'good'} />
        {Number(t.tips) > 0 && <Tile label={tx('Propinas')} value={cur(Number(t.tips))} hint={tx('Aparte de los ingresos')} />}
        {Number(t.owed) > 0 && <Tile label={tx('Por cobrar')} value={cur(Number(t.owed))} hint={tn(Number(t.owed_count), '{n} cita con deuda', '{n} citas con deuda')} tone="bad" />}
        <Tile label={tx('Citas atendidas')} value={String(t.done)} hint={t.upcoming ? tx('{upcoming} por venir', { upcoming: t.upcoming }) : undefined} />
        <Tile label={tx('Clientes')} value={String(t.customers)} hint={tx('{new_customers} nuevos', { new_customers: t.new_customers })} />
        <Tile label={tx('Ticket medio')} value={t.done ? cur(Math.round(avgTicket)) : '—'} />
        <Tile label={tx('Asistencia')} value={showRate === null ? '—' : `${showRate}%`} hint={t.no_shows ? tx('{no_shows} no vinieron', { no_shows: t.no_shows }) : undefined} />
        <Tile label={tx('Canceladas')} value={String(t.cancelled)} hint={cancelRate === null ? undefined : tx('{cancelRate}% de las reservas', { cancelRate: cancelRate })} />
        <Tile label={tx('Reservas online')} value={String(t.web)} hint={tx('{manual} añadidas por ti', { manual: t.manual })} />
        <Tile label={tx('Día con más citas')} value={t.bookings ? WEEKDAYS[busiestDay] : '—'} />
      </div>

      {showMethods && (
        <section className="card">
          <h2 className="font-bold">{tx('Cómo te pagaron')}</h2>
          <p className="text-sm text-slate-500">{tx('Lo cobrado en este periodo: citas e ingresos extra')}</p>
          <div className="mt-3">
            <RankBars
              items={[
                { label: tx('Efectivo'), value: Number(methods.efectivo) },
                { label: tx('Transferencia'), value: Number(methods.transferencia) },
                { label: tx('Otro'), value: Number(methods.otro) },
                { label: tx('Sin apuntar'), value: Number(methods.sin_apuntar) },
              ].filter((x) => x.value > 0)}
              format={cur}
            />
          </div>
        </section>
      )}

      {other > 0 && (
        <section className="card">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-bold">{tx('Ingresos extra por categoría')}</h2>
            <Link to={incomesLink} className="text-sm font-semibold text-brand">{tx('Ver ingresos')}</Link>
          </div>
          <div className="mt-3">
            <RankBars items={(s.incomes_by_category || []).map((x) => ({ label: x.category, value: Number(x.total) }))} format={cur} />
          </div>
        </section>
      )}

      {expenses > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card md:col-span-2">
            <h2 className="font-bold">{tx('Ganancia')}{' '}{long ? tx('por semana') : tx('por día')}</h2>
            <p className="text-sm text-slate-500">{tx('Ingresos menos gastos')}</p>
            <BarChart bars={bars.map((b) => ({ label: b.label, value: Math.max(0, b.revenue - b.spent), tip: tx('{span} · ingresos {cur} · gastos {cur2} · ganancia {cur3}', { span: b.span, cur: cur(b.revenue), cur2: cur(b.spent), cur3: cur(b.revenue - b.spent) }) }))} format={cur} labelEvery={every} />
          </section>
          <section className="card md:col-span-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-bold">{tx('Gastos por categoría')}</h2>
              <Link to={expensesLink} className="text-sm font-semibold text-brand">{tx('Ver gastos')}</Link>
            </div>
            <div className="mt-3">
              <RankBars items={(s.expenses_by_category || []).map((x) => ({ label: x.category, value: Number(x.total) }))} format={cur} />
            </div>
          </section>
        </div>
      )}

      {t.bookings === 0 && t.cancelled === 0 ? (
        <div className="card text-center text-slate-600">{tx('No hay citas en este periodo.')}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card md:col-span-2">
            <h2 className="font-bold">{tx('Ingresos')}{' '}{long ? tx('por semana') : tx('por día')}</h2>
            <p className="text-sm text-slate-500">{other > 0 ? tx('Citas atendidas (o ya pasadas sin marcar) e ingresos extra') : tx('Citas atendidas (o ya pasadas sin marcar)')}</p>
            <BarChart bars={bars.map((b) => ({ label: b.label, value: b.revenue, tip: `${b.span} · ${cur(b.revenue)}` }))} format={cur} labelEvery={every} />
          </section>
          <section className="card md:col-span-2">
            <h2 className="font-bold">{tx('Citas')}{' '}{long ? tx('por semana') : tx('por día')}</h2>
            <BarChart bars={bars.map((b) => ({ label: b.label, value: b.bookings, tip: `${b.span} · ${b.bookings === 1 ? tx('1 cita') : tx('{n} citas', { n: b.bookings })}` }))} labelEvery={every} />
          </section>
          <section className="card">
            <h2 className="font-bold">{tx('Servicios más pedidos')}</h2>
            <div className="mt-3">
              {s.top_services.length === 0 ? <p className="text-slate-500">{tx('Sin servicios en este periodo.')}</p> : (
                <RankBars items={s.top_services.map((x) => ({ label: x.name, value: x.count, extra: cur(x.revenue) }))} />
              )}
            </div>
          </section>
          <section className="card">
            <h2 className="font-bold">{tx('Días de la semana')}</h2>
            <BarChart
              height={110}
              bars={weekdayOrder.map((d) => ({ label: WEEKDAYS_SHORT[d], value: s.by_weekday[d], tip: tx('{v} · {v2} citas', { v: WEEKDAYS[d], v2: s.by_weekday[d] }) }))}
            />
          </section>
          {hours.length > 0 && (
            <section className="card md:col-span-2">
              <h2 className="font-bold">{tx('Horas más pedidas')}</h2>
              <BarChart
                height={110}
                bars={hours.map((h) => {
                  const n = s.by_hour.find((x) => x.hour === h)?.count || 0
                  const hh = String(h).padStart(2, '0')
                  const h12 = h % 12 === 0 ? 12 : h % 12
                  return { label: `${h12}${h < 12 ? 'a' : 'p'}`, value: n, tip: tx('{time12} – {time122} · {n} citas', { time12: time12(`${hh}:00`), time122: time12(`${hh}:59`), n: n }) }
                })}
              />
            </section>
          )}
        </div>
      )}
    </>
  )
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i)
}

function Tile({ label, value, hint, link, tone }: { label: string; value: string; hint?: string; link?: string; tone?: 'good' | 'bad' }) {
  const body = (
    <>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 truncate text-xl font-extrabold ${tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : ''}`}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-xs text-slate-400">{hint}</p>}
    </>
  )
  const cls = 'block rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200'
  return link ? <Link to={link} className={`${cls} hover:ring-slate-300`}>{body}</Link> : <div className={cls}>{body}</div>
}
