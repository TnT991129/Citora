import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { InstallReminder } from '../../components/InstallReminder'
import { Alert, Button, Modal, WhatsAppIcon } from '../../components/ui'
import { buildMessage, fetchAppointments, fetchUnmarked, isActive, servicesText } from '../../lib/appointments'
import { errorMessage } from '../../lib/errors'
import { addDays, dateKey, money, timeOf, todayKey, dayTitle, weekdayOf, WEEKDAYS_SHORT } from '../../lib/format'
import { hasModule } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import type { Appointment } from '../../lib/types'
import { waLink } from '../../lib/whatsapp'
import { AppointmentModal } from './AppointmentModal'
import { usePanel } from './context'
import { DayTimeline, PublishFreeSlots, useDaySlots } from './DayTimeline'
import { FirstSteps, useFirstStepsVisible } from './FirstSteps'
import { Icon } from './Panel'
import { NewAppointment } from './NewAppointment'
import { BirthdayCard } from './Birthdays'
import { RateCard } from './RateCard'
import { demoDay, demoSlots } from './tutorial'
import { serverNow } from '../../lib/clockSkew'
import { t as tx, tn } from '../../lib/i18n'
import { charged } from '../../lib/payment'
import { Ficha, YourDay } from './DeskAgenda'
import { useAbsences } from './useAbsences'
import { awayHours } from '../../lib/absences'
import { IS_INT } from '../../lib/market'

export default function Today() {
  const { business, status, staff, services, link, tutorial } = usePanel()
  const tz = business.timezone
  const today = todayKey(tz)
  const tomorrow = addDays(today, 1)
  const [params, setParams] = useSearchParams()
  const [real, setReal] = useState<Appointment[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // La cita abierta en la hoja de abajo (su ficha) y, si hace falta, la ventana completa de siempre
  const [selected, setSelected] = useState<string | null>(null)
  const [modal, setModal] = useState<{ a: Appointment; complete?: boolean; move?: boolean } | null>(null)
  const [unmarked, setUnmarked] = useState<Appointment[]>([])
  const [adding, setAdding] = useState<{ date: string; time: string } | null>(null)
  const [day, setDay] = useState(today)
  const [who, setWho] = useState('')
  const [yourDay, setYourDay] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)
  const realSlots = useDaySlots(day, refresh)
  const absences = useAbsences(day, refresh)
  const stepsVisible = useFirstStepsVisible()

  // Tutorial: un día de ejemplo que nunca se guarda
  const demo = tutorial.active
  const [demoList, setDemoList] = useState<Appointment[]>([])
  useEffect(() => {
    if (demo) {
      setDay(today)
      setWho('')
      setSelected(null)
      setYourDay(false)
      setDemoList(demoDay(today, tz, services, business.id))
    }
  }, [demo, today, tz, services, business.id])

  const load = useCallback(async () => {
    try {
      setReal(await fetchAppointments(business, today, addDays(today, 30)))
      setUnmarked(await fetchUnmarked())
      setRefresh((n) => n + 1)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [business, today])

  useEffect(() => {
    load()
  }, [load])

  // "Nueva cita" del menú: ?nueva=1
  useEffect(() => {
    if (params.get('nueva') !== '1') return
    params.delete('nueva')
    setParams(params, { replace: true })
    if (!demo) setAdding({ date: today, time: '' })
  }, [params, setParams, today, demo])

  const list = demo ? demoList : real
  const slots = useMemo(() => (demo ? demoSlots() : realSlots), [demo, realSlots])

  if (error && !demo && !list) return <Alert>{error}</Alert>
  if (!list) return <TodaySkeleton />

  const team = staff.filter((s) => s.active)
  const now = serverNow()
  const ofDay = list.filter((a) => dateKey(a.starts_at, tz) === day)
  const activeDay = ofDay.filter(isActive)
  // Por confirmar: solo las que aún no han pasado (las pasadas salen en "¿Vinieron?")
  const pending = list.filter((a) => a.status === 'pendiente' && new Date(a.ends_at).getTime() > now)
  const pendingDay = activeDay.filter((a) => a.status === 'pendiente' && new Date(a.ends_at).getTime() > now)
  const expected = activeDay.reduce((s, a) => s + Number(a.total), 0)
  const collected = activeDay.filter((a) => a.status === 'completada').reduce((s, a) => s + charged(a), 0)
  const canWhatsApp = hasModule(status.effective_plan, 'whatsapp')
  const tomorrows = list.filter((a) => dateKey(a.starts_at, tz) === tomorrow && isActive(a))
  const toDo = pending.length + (demo ? 0 : unmarked.length) + (canWhatsApp && tomorrows.length > 0 && !demo ? 1 : 0)
  const next = day === today ? activeDay.find((a) => (a.status === 'pendiente' || a.status === 'confirmada') && new Date(a.ends_at).getTime() > now) : undefined
  const shown = who ? ofDay.filter((a) => a.staff_id === who) : ofDay
  const freeCount = slots?.filter((s) => s.available).length ?? 0
  const sel = selected ? [...list, ...unmarked].find((a) => a.id === selected) || null : null
  const changed = () => { setModal(null); setAdding(null); load() }

  const confirm = async (a: Appointment) => {
    if (demo) {
      setDemoList((l) => l.map((x) => (x.id === a.id ? { ...x, status: 'confirmada' } : x)))
      return
    }
    setConfirming(a.id)
    const { error } = await supabase.from('appointments').update({ status: 'confirmada' }).eq('id', a.id)
    setConfirming(null)
    if (error) setError(errorMessage(error))
    else load()
  }
  const setStatus = async (a: Appointment, s: 'no_asistio' | 'cancelada') => {
    const { error } = await supabase.from('appointments').update({ status: s }).eq('id', a.id)
    if (error) setError(errorMessage(error))
    else load()
  }

  const openAppt = (a: Appointment) => {
    if (demo) return
    setYourDay(false)
    setSelected(a.id)
  }
  const newAppt = (time = '') => !demo && setAdding({ date: day, time })
  const pickDay = (d: string) => {
    if (demo) return
    setDay(d)
  }

  return (
    <div className="space-y-4">
      {!stepsVisible && !demo && <InstallReminder appName={business.name} pushLink={link('ajustes')} />}

      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{day === today ? greeting(tz) : day === tomorrow ? tx('Mañana') : tx('Próximamente')}</p>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{dayTitle(day)}</h1>
      </div>

      <DayStrip today={today} day={day} list={list} onDay={pickDay} />

      {/* El resumen del día: al tocarlo se abre «Tu día» */}
      <button
        type="button"
        onClick={() => !demo && setYourDay(true)}
        data-tour="resumen"
        className="card flex w-full items-center gap-3 p-3.5 text-left"
        aria-haspopup="dialog"
      >
        <span className="min-w-0 flex-1 text-[15px] text-slate-500">
          <b className="text-slate-900">{tn(activeDay.length, '{n} cita', '{n} citas')}</b>
          {pendingDay.length > 0 && <> · <b className="text-amber-700">{tn(pendingDay.length, '{n} por confirmar', '{n} por confirmar')}</b></>}
          {' · '}
          {day <= today
            ? <><b className="text-emerald-700">{money(collected, business.currency)}</b> {tx('cobrado')}</>
            : <>{money(expected, business.currency)} {tx('previstos')}</>}
        </span>
        {toDo > 0 && <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white" aria-label={tx('{n} cosas pendientes de ti', { n: toDo })}>{toDo}</span>}
        <span className="shrink-0 text-sm font-semibold text-brand">{tx('Tu día')}</span>
        <Icon name="chevron" className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {!demo && <FirstSteps />}

      <RateCard />
      {!demo && <BirthdayCard />}

      {error && <Alert>{error}</Alert>}

      {next && (
        <button
          onClick={() => openAppt(next)}
          className="relative flex w-full items-center gap-4 overflow-hidden rounded-2xl bg-brand bg-btn-grad p-4 text-left text-white shadow-lg shadow-brand/25 transition active:scale-[0.99] sm:p-5"
        >
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10" />
          <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-white/20 leading-none">
            <Icon name="clock" className="h-6 w-6" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-xs font-bold uppercase tracking-[0.14em] text-white/75">{tx('Próxima cita ·')}{' '}{untilText(next.starts_at, now)}</span>
            <span className="mt-0.5 block truncate text-lg font-extrabold sm:text-xl">{timeOf(next.starts_at, tz, true)} · {next.customer_name}</span>
          </span>
          <Icon name="chevron" className="relative h-5 w-5 shrink-0 text-white/80" />
        </button>
      )}

      {pending.length > 0 && (
        <section>
          <h2 className="mb-2.5 font-extrabold tracking-tight">{tx('Por confirmar')}</h2>
          <div className="space-y-2">
            {pending.slice(0, 3).map((a, i) => (
              <div key={a.id} className="card flex items-center gap-3 p-3 sm:p-3.5">
                <button onClick={() => openAppt(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span aria-hidden className="h-10 w-1 shrink-0 rounded-full bg-amber-400" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{a.customer_name}</span>
                    <span className="block truncate text-sm text-slate-500">
                      {dateKey(a.starts_at, tz) === today ? tx('Hoy') : dayTitle(dateKey(a.starts_at, tz))}, {timeOf(a.starts_at, tz, true)} · {servicesText(a)}
                    </span>
                  </span>
                </button>
                <Button size="sm" onClick={() => confirm(a)} loading={confirming === a.id} data-tour={i === 0 ? 'confirm' : undefined}>
                  {tx('Confirmar')}
                </Button>
              </div>
            ))}
          </div>
          {pending.length > 3 && (
            <button type="button" onClick={() => setYourDay(true)} className="mt-2 text-sm font-semibold text-brand">
              {tx('Ver las {n} por confirmar', { n: pending.length })}
            </button>
          )}
        </section>
      )}

      <section>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="min-w-0 text-sm text-slate-500">
            {slots && slots.length > 0
              ? <b className="text-emerald-700">{tn(freeCount, '{n} hueco libre', '{n} huecos libres')}</b>
              : tx('Sin horario abierto')}
            {slots && freeCount > 0 && tx(' · toca uno para añadir una cita')}
          </p>
          {(day === today || day === tomorrow) && (
            <Button size="sm" variant="ghost" onClick={() => !demo && setPublishing(true)} disabled={!slots} className="shrink-0 text-brand">
              <Icon name="sparkles" className="h-4 w-4" /> {tx('Publicar huecos')}
            </Button>
          )}
        </div>
        {team.length > 1 && (
          <div className="no-scrollbar -mx-4 mb-2.5 flex gap-1.5 overflow-x-auto px-4" role="group" aria-label={tx('Profesional')}>
            {[{ id: '', name: tx('Todos') }, ...team.map((s) => ({ id: s.id, name: s.name }))].map((s) => (
              <button
                key={s.id || 'all'}
                type="button"
                aria-pressed={who === s.id}
                onClick={() => !demo && setWho(s.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${who === s.id ? 'bg-brand text-white shadow-md shadow-brand/30' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}
        {absences.length > 0 && (
          <p className="mb-2.5 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <b>{tx('Ausencias')}:</b>{' '}
            {absences.map((a) => `${a.staff_id ? staff.find((s) => s.id === a.staff_id)?.name || '' : business.owner_name?.trim() || tx('Yo')} (${awayHours(a)})`).join(', ')}
          </p>
        )}
        <div data-tour="dia">
          <DayTimeline
            day={day}
            isToday={day === today}
            list={shown}
            slots={slots}
            onOpen={openAppt}
            onPick={(time) => newAppt(time)}
          />
        </div>
      </section>

      {yourDay && (
        <Modal open onClose={() => setYourDay(false)} title={tx('Tu día')}>
          <YourDay
            list={list}
            unmarked={demo ? [] : unmarked}
            canWhatsApp={canWhatsApp}
            onOpen={openAppt}
            onConfirm={confirm}
            onCame={(a) => { setYourDay(false); setModal({ a, complete: true }) }}
            onNoShow={(a) => setStatus(a, 'no_asistio')}
            demo={demo}
          />
        </Modal>
      )}
      {sel && !modal && (
        <Modal open onClose={() => setSelected(null)} title={sel.customer_name}>
          <Ficha
            key={sel.id}
            a={sel}
            bare
            onClose={() => setSelected(null)}
            onConfirm={() => confirm(sel)}
            onCharge={() => setModal({ a: sel, complete: true })}
            onMove={() => setModal({ a: sel, move: true })}
            onNoShow={() => setStatus(sel, 'no_asistio')}
            onCancel={async () => { await setStatus(sel, 'cancelada'); setSelected(null) }}
            onFull={() => setModal({ a: sel })}
            onChanged={changed}
          />
        </Modal>
      )}
      {modal && <AppointmentModal appointment={modal.a} complete={modal.complete} move={modal.move} onClose={() => setModal(null)} onChanged={() => { setSelected(null); changed() }} />}
      {adding && <NewAppointment defaultDate={adding.date} defaultTime={adding.time} defaultStaff={who || null} onClose={() => setAdding(null)} onCreated={changed} />}
      {publishing && slots && <PublishFreeSlots when={day === today ? 'hoy' : 'mañana'} slots={slots} onClose={() => setPublishing(false)} />}
      {demo && tutorial.step?.sheet === 'nueva' && <DemoNewSheet />}
    </div>
  )
}

/** La tira de días: hoy y las dos semanas siguientes, con un punto si hay citas */
function DayStrip({ today, day, list, onDay }: { today: string; day: string; list: Appointment[]; onDay: (d: string) => void }) {
  const { business } = usePanel()
  const tz = business.timezone
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i))
  const count = (d: string) => list.filter((a) => isActive(a) && dateKey(a.starts_at, tz) === d).length
  return (
    <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5" role="group" aria-label={tx('Elige el día')}>
      {days.map((d) => {
        const n = count(d)
        const on = d === day
        return (
          <button
            key={d}
            type="button"
            onClick={() => onDay(d)}
            aria-pressed={on}
            aria-label={`${d === today ? tx('Hoy') : dayTitle(d)} · ${tn(n, '{n} cita', '{n} citas')}`}
            className={`flex w-[52px] shrink-0 flex-col items-center rounded-2xl py-2 transition ${on ? 'bg-brand text-white shadow-md shadow-brand/30' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
          >
            <span className={`text-[11px] font-semibold uppercase ${on ? 'text-white/80' : 'text-slate-500'}`}>{d === today ? tx('Hoy') : WEEKDAYS_SHORT[weekdayOf(d)]}</span>
            <span className="text-lg font-extrabold leading-tight tabular-nums">{Number(d.slice(8, 10))}</span>
            <span aria-hidden className={`mt-0.5 h-1.5 w-1.5 rounded-full ${n ? (on ? 'bg-white' : 'bg-brand') : 'bg-transparent'}`} />
          </button>
        )
      })}
    </div>
  )
}

/** La hoja de "Nueva cita" del tutorial: igual que la de verdad, pero de ejemplo (no guarda nada) */
export function DemoNewSheet() {
  const { services } = usePanel()
  const s = services.find((x) => x.active && !x.is_extra)
  const field = (label: string, value: string) => (
    <div>
      <p className="label">{label}</p>
      <div className="input bg-slate-50 text-slate-700">{value}</div>
    </div>
  )
  return (
    <Modal
      open
      onClose={() => {}}
      title={tx('Nueva cita')}
      footer={<Button block size="lg" data-tour="guardar">{tx('Guardar cita')}</Button>}
    >
      <div className="space-y-4">
        {field(tx('Quién viene'), IS_INT ? 'Jane Smith · 1 305 555 0000' : 'Juana Gómez · 53 5555 0000')}
        {field(tx('Qué se va a hacer'), s ? s.name : tx('Tu servicio'))}
        {field(tx('Qué día y a qué hora'), tx('Hoy, 1:00 p. m.'))}
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">{tx('Es una cita de ejemplo: no se guarda.')}</p>
      </div>
    </Modal>
  )
}

/**
 * Recordatorios de mañana. Con "Avisar a todos" se van enviando uno detrás de otro: al volver de
 * WhatsApp ya está listo el siguiente, a un toque. Cada envío queda apuntado (como en Recordatorios).
 */
export function TomorrowReminders({ list, onClose }: { list: Appointment[]; onClose: () => void }) {
  const { business } = usePanel()
  const tz = business.timezone
  const withPhone = list.filter((a) => a.customer_phone.length >= 8 && (a.status === 'pendiente' || a.status === 'confirmada'))
  const [sent, setSent] = useState<Set<string>>(() => new Set(withPhone.filter((a) => a.reminded_at).map((a) => a.id)))
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [chain, setChain] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const markSent = async (a: Appointment) => {
    setSent((s) => new Set(s).add(a.id))
    const { error } = await supabase.from('appointments').update({ reminded_at: new Date().toISOString() }).eq('id', a.id)
    if (error) setError(errorMessage(error))
  }

  const toSend = withPhone.filter((a) => !sent.has(a.id))
  const next = toSend.find((a) => !skipped.has(a.id))
  const done = withPhone.length - toSend.length

  return (
    <section className="card">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-extrabold tracking-tight"><Icon name="bell" className="h-5 w-5 text-brand" /> {tx('Recordatorios para mañana')}</h2>
        <button onClick={onClose} className="-mr-1 -mt-1 rounded-full p-1.5 text-slate-400 hover:bg-slate-100" aria-label={tx('Cerrar')}><Icon name="x" className="h-4 w-4" /></button>
      </div>
      <p className="text-sm text-slate-500">
        {withPhone.length === 0 ? tx('Ninguna cita de mañana tiene teléfono.') : toSend.length === 0 ? tx('¡Todos avisados! ✅') : tx('{done} de {length} avisados', { done: done, length: withPhone.length })}
      </p>

      {withPhone.length > 0 && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-[#25D366] transition-all duration-500" style={{ width: `${(done / withPhone.length) * 100}%` }} />
        </div>
      )}

      {!chain && toSend.length > 1 && (
        <Button block variant="whatsapp" onClick={() => { setSkipped(new Set()); setChain(true) }} className="mt-3">
          <WhatsAppIcon className="h-4 w-4" /> {tx('Avisar a todos (')}{toSend.length})
        </Button>
      )}

      {error && <div className="mt-3"><Alert>{error}</Alert></div>}

      {chain && next && (
        <div className="ui-fade mt-4 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-700">
            {tx('Siguiente ·')}{' '}{withPhone.indexOf(next) + 1} {tx('de')}{' '}{withPhone.length}
          </p>
          <p className="mt-1 truncate text-lg font-extrabold text-emerald-900">{timeOf(next.starts_at, tz, true)} · {next.customer_name}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={waLink(next.customer_phone, buildMessage('recordatorio', next, business))}
              target="_blank"
              rel="noreferrer"
              onClick={() => markSent(next)}
              className="inline-flex basis-full items-center justify-center gap-2 rounded-btn bg-[#25D366] px-4 py-3 font-semibold text-[#05301a] shadow-sm active:scale-[0.98]"
            >
              <WhatsAppIcon className="h-4 w-4" /> {tx('Enviar a')}{' '}{next.customer_name.split(' ')[0]}
            </a>
            <Button size="sm" variant="secondary" className="flex-1" onClick={() => setSkipped((s) => new Set(s).add(next.id))}>{tx('Saltar este')}</Button>
            <Button size="sm" variant="ghost" className="flex-1" onClick={() => setChain(false)}>{tx('Parar')}</Button>
          </div>
        </div>
      )}
      {chain && !next && toSend.length > 0 && (
        <p className="mt-4 text-sm text-slate-500">{tx('Saltaste')}{' '}{toSend.length === 1 ? tx('una') : toSend.length}{tx('. Puedes enviarlas abajo.')}</p>
      )}

      <ul className="mt-3 divide-y divide-slate-100">
        {list.map((a) => {
          const isSent = sent.has(a.id)
          return (
            <li key={a.id} className={`flex items-center justify-between gap-2 py-2.5 ${isSent ? 'opacity-60' : ''}`}>
              <span className="min-w-0 truncate">
                {isSent && <span className="mr-1 text-emerald-600">✓</span>}
                <b>{timeOf(a.starts_at, tz, true)}</b> · {a.customer_name}
              </span>
              {a.customer_phone.length >= 8 ? (
                <a
                  href={waLink(a.customer_phone, buildMessage('recordatorio', a, business))}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => markSent(a)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-btn bg-[#25D366] px-3 py-1.5 text-sm font-semibold text-[#05301a]"
                >
                  <WhatsAppIcon className="h-4 w-4" /> {isSent ? tx('Otra vez') : tx('Recordar')}
                </a>
              ) : (
                <span className="text-xs text-slate-400">{tx('Sin teléfono')}</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Silueta de la pantalla mientras cargan las citas (parece más rápido que una ruedita) */
function TodaySkeleton() {
  const bar = 'animate-pulse rounded-xl bg-slate-200'
  return (
    <div className="space-y-5" aria-busy="true" aria-label={tx('Cargando')}>
      <div className="space-y-2">
        <div className={`h-4 w-28 ${bar}`} />
        <div className={`h-8 w-56 ${bar}`} />
        <div className={`h-4 w-64 ${bar}`} />
      </div>
      <div className={`h-20 ${bar}`} />
      <div className={`h-9 w-48 rounded-full ${bar}`} />
      <div className="card space-y-3 p-4">
        {[70, 40, 90, 55].map((w, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className={`h-3 w-9 ${bar}`} />
            <span className={`h-12 ${bar}`} style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** "Buenos días", "Buenas tardes" o "Buenas noches" según la hora del negocio */
export function greeting(tz: string): string {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date(serverNow())))
  return h < 12 ? tx('Buenos días') : h < 19 ? tx('Buenas tardes') : tx('Buenas noches')
}

/** "en 45 min", "en 2 h", "ahora" */
function untilText(iso: string, now: number): string {
  const min = Math.round((new Date(iso).getTime() - now) / 60000)
  if (min <= 0) return 'ahora'
  if (min < 60) return tx('en {min} min', { min: min })
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? tx('en {h} h {m} min', { h: h, m: m }) : tx('en {h} h', { h: h })
}
