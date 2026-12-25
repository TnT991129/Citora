// Agenda del ordenador (modelo C, «la agenda manda»): una columna por profesional con la raya de la
// hora actual, colores por estado y huecos que se tocan para apuntar una cita; a la derecha, «Tu día»
// (sustituye a la pantalla Hoy) y, al tocar una cita, su ficha en ese mismo sitio. En el móvil, Today usa
// «Tu día» y la ficha en hojas que suben desde abajo. Las acciones son las mismas de siempre: no cambia nada de lo que se guarda.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { InstallReminder } from '../../components/InstallReminder'
import { Alert, Button, CopyButton, LinkButton, WhatsAppIcon } from '../../components/ui'
import { buildMessage, fetchAppointments, fetchUnmarked, isActive, isUnmarked, servicesText, type MessageKind } from '../../lib/appointments'
import { serverNow } from '../../lib/clockSkew'
import { dayBounds, hourLabel, layoutDay, minuteOf, slotStep } from '../../lib/dayPlan'
import { errorMessage } from '../../lib/errors'
import { addDays, dateKey, dayTitle, fromMin, money, price, timeOf, todayKey, toMin } from '../../lib/format'
import { t as tx, tn } from '../../lib/i18n'
import { charged } from '../../lib/payment'
import { hasModule } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import type { Appointment, ClosedSlot, Staff } from '../../lib/types'
import { publicUrl } from '../../lib/url'
import { shareLink, waLink } from '../../lib/whatsapp'
import { AppointmentModal } from './AppointmentModal'
import { usePanel } from './context'
import { LoyaltyBox } from './LoyaltyBox'
import { PublishFreeSlots, useDaySlots } from './DayTimeline'
import { FirstSteps, useFirstStepsVisible } from './FirstSteps'
import { useAbsences } from './useAbsences'
import { awayRange, type Absence } from '../../lib/absences'
import { NewAppointment, OWNER } from './NewAppointment'
import { Icon } from './Panel'
import { BirthdayCard } from './Birthdays'
import { RateCard } from './RateCard'
import { DemoNewSheet, greeting, TomorrowReminders } from './Today'
import { demoDay, demoSlots } from './tutorial'

/** Píxeles por minuto: una hora mide 84 px */
const PX = 1.4

/** Una columna de la agenda: un profesional, «Sin asignar» o el negocio entero (si no tiene equipo) */
interface Col { id: string | null; name: string; photo: string | null; list: Appointment[] }

export default function DeskAgenda() {
  const { business, status, staff, services, link, tutorial } = usePanel()
  const tz = business.timezone
  const today = todayKey(tz)
  const demo = tutorial.active
  const [day, setDay] = useState(today)
  const [who, setWho] = useState('')
  const [base, setBase] = useState<Appointment[] | null>(null)
  const [extra, setExtra] = useState<Appointment[] | null>(null)
  const [unmarked, setUnmarked] = useState<Appointment[]>([])
  const [closedSlots, setClosedSlots] = useState<ClosedSlot[]>([])
  const [closedDay, setClosedDay] = useState<string | null | false>(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [modal, setModal] = useState<{ a: Appointment; complete?: boolean; move?: boolean } | null>(null)
  const [adding, setAdding] = useState<{ time: string; staff: string | null } | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [demoList, setDemoList] = useState<Appointment[]>([])
  const realSlots = useDaySlots(day, refresh)
  const absences = useAbsences(day, refresh)
  const stepsVisible = useFirstStepsVisible()

  // Tutorial: el día de ejemplo de siempre (no se guarda nada)
  useEffect(() => {
    if (!demo) return
    setDay(today)
    setSelected(null)
    // Con equipo, las citas de ejemplo se reparten entre sus columnas
    const team = staff.filter((s) => s.active)
    setDemoList(demoDay(today, tz, services, business.id).map((a, i) => ({ ...a, staff_id: team.length ? team[i % team.length].id : null })))
  }, [demo, today, tz, services, staff, business.id])

  const load = useCallback(async () => {
    try {
      setBase(await fetchAppointments(business, today, addDays(today, 30)))
      setUnmarked(await fetchUnmarked())
      setRefresh((n) => n + 1)
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [business, today])
  useEffect(() => {
    load()
  }, [load])

  // Un día fuera de los próximos 30: sus citas aparte
  const inBase = day >= today && day <= addDays(today, 30)
  useEffect(() => {
    if (inBase || demo) return setExtra(null)
    let alive = true
    setExtra(null)
    fetchAppointments(business, day, day).then((l) => alive && setExtra(l), (e) => alive && setError(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [business, day, inBase, demo, refresh])

  // Horas bloqueadas (descansos) y si el día está cerrado
  useEffect(() => {
    if (demo) return
    let alive = true
    Promise.all([
      supabase.from('closed_slots').select('*').eq('day', day),
      supabase.from('closed_days').select('reason').eq('day', day).maybeSingle(),
    ]).then(([s, d]) => {
      if (!alive) return
      setClosedSlots((s.data as ClosedSlot[]) || [])
      setClosedDay(d.data ? ((d.data as { reason: string | null }).reason || null) : false)
    }, () => {})
    return () => {
      alive = false
    }
  }, [day, demo, refresh])

  const list = demo ? demoList : base
  const dayList = useMemo(() => {
    const src = demo ? demoList : inBase ? base : extra
    return src ? src.filter((a) => dateKey(a.starts_at, tz) === day) : null
  }, [demo, demoList, inBase, base, extra, day, tz])
  const slots = demo ? demoSlots() : realSlots

  const changed = () => {
    setModal(null)
    setAdding(null)
    load()
  }

  const confirm = async (a: Appointment) => {
    if (demo) return setDemoList((l) => l.map((x) => (x.id === a.id ? { ...x, status: 'confirmada' } : x)))
    const { error } = await supabase.from('appointments').update({ status: 'confirmada' }).eq('id', a.id)
    if (error) setError(errorMessage(error))
    else load()
  }
  const setStatus = async (a: Appointment, s: 'no_asistio' | 'cancelada') => {
    const { error } = await supabase.from('appointments').update({ status: s }).eq('id', a.id)
    if (error) setError(errorMessage(error))
    else load()
  }
  const open = (a: Appointment) => !demo && setSelected(a.id)

  if (error && !demo && !list) return <Alert>{error}</Alert>

  const team = staff.filter((s) => s.active)
  const sel = selected ? [...(dayList || []), ...(list || []), ...unmarked].find((a) => a.id === selected) || null : null

  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1 space-y-4">
        {!stepsVisible && !demo && <InstallReminder appName={business.name} pushLink={link('ajustes')} />}
        {!demo && <FirstSteps />}
        <RateCard />
        {!demo && <BirthdayCard />}
        {error && <Alert>{error}</Alert>}

        <Toolbar
          day={day}
          today={today}
          onDay={(d) => { setDay(d); setSelected(null) }}
          team={team}
          who={who}
          onWho={setWho}
          onNew={() => !demo && setAdding({ time: '', staff: who || null })}
          onPublish={day === today || day === addDays(today, 1) ? () => !demo && setPublishing(true) : undefined}
          weekLink={link('agenda')}
          demo={demo}
        />

        <div data-tour="dia">
          {!dayList || !slots ? (
            <div className="card h-[480px] animate-pulse" />
          ) : (
            <Grid
              day={day}
              isToday={day === today}
              list={dayList}
              slots={slots}
              team={team}
              who={who}
              closedSlots={closedSlots}
              absences={absences}
              closedDay={closedDay}
              selected={selected}
              onOpen={open}
              onPick={(time, staffId) => !demo && setAdding({ time, staff: staffId })}
            />
          )}
        </div>
      </div>

      <aside className="sticky top-[74px] w-[340px] shrink-0 self-start" aria-label={sel ? tx('Ficha de la cita') : tx('Tu día')}>
        {sel ? (
          <Ficha
            key={sel.id}
            a={sel}
            onClose={() => setSelected(null)}
            onConfirm={() => confirm(sel)}
            onCharge={() => setModal({ a: sel, complete: true })}
            onMove={() => setModal({ a: sel, move: true })}
            onNoShow={() => setStatus(sel, 'no_asistio')}
            onCancel={() => setStatus(sel, 'cancelada')}
            onFull={() => setModal({ a: sel })}
            onChanged={changed}
          />
        ) : (
          <YourDay
            list={list}
            unmarked={demo ? [] : unmarked}
            canWhatsApp={hasModule(status.effective_plan, 'whatsapp')}
            onOpen={open}
            onConfirm={confirm}
            onCame={(a) => setModal({ a, complete: true })}
            onNoShow={(a) => setStatus(a, 'no_asistio')}
            demo={demo}
          />
        )}
      </aside>

      {modal && <AppointmentModal appointment={modal.a} complete={modal.complete} move={modal.move} onClose={() => setModal(null)} onChanged={changed} />}
      {adding && <NewAppointment defaultDate={day} defaultTime={adding.time} defaultStaff={adding.staff} onClose={() => setAdding(null)} onCreated={changed} />}
      {publishing && slots && <PublishFreeSlots when={day === today ? 'hoy' : 'mañana'} slots={slots} onClose={() => setPublishing(false)} />}
      {demo && tutorial.step?.sheet === 'nueva' && <DemoNewSheet />}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------

function Toolbar({ day, today, onDay, team, who, onWho, onNew, onPublish, weekLink, demo }: {
  day: string
  today: string
  onDay: (d: string) => void
  team: Staff[]
  who: string
  onWho: (id: string) => void
  onNew: () => void
  onPublish?: () => void
  weekLink: string
  demo: boolean
}) {
  const { business } = usePanel()
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="mr-auto min-w-0">
        <p className="text-sm font-medium text-slate-500">{day === today ? greeting(business.timezone) : day < today ? tx('Día pasado') : tx('Próximamente')}</p>
        <h1 className="truncate text-2xl font-extrabold leading-tight tracking-tight">{dayTitle(day)}</h1>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onDay(addDays(day, -1))} className="pn-ibtn" aria-label={tx('Día anterior')} disabled={demo}>
          <Icon name="chevron" className="h-4 w-4 rotate-180" />
        </button>
        <button type="button" onClick={() => onDay(today)} className="pn-btn2 !min-h-[34px] !px-3" disabled={demo || day === today}>{tx('Hoy')}</button>
        <button type="button" onClick={() => onDay(addDays(day, 1))} className="pn-btn2 !min-h-[34px] !w-[34px] !px-0" aria-label={tx('Día siguiente')} disabled={demo}>
          <Icon name="chevron" className="h-4 w-4" />
        </button>
      </div>
      <div className="flex rounded-[10px] border border-slate-200 p-[3px]" role="group" aria-label={tx('Vista')}>
        <span className="rounded-[7px] bg-brand px-3 py-1 text-[13.5px] font-semibold text-white" aria-current="true">{tx('Día')}</span>
        <Link to={weekLink} className="rounded-[7px] px-3 py-1 text-[13.5px] font-semibold text-slate-500 hover:text-slate-900">{tx('Semana')}</Link>
      </div>
      {team.length > 1 && (
        <select value={who} onChange={(e) => onWho(e.target.value)} className="input !min-h-[38px] !w-auto !py-1 text-sm" aria-label={tx('Profesional')}>
          <option value="">{tx('Todo el equipo')}</option>
          {team.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}
      {onPublish && (
        <button type="button" onClick={onPublish} className="pn-btn2 !min-h-[38px]">
          <Icon name="sparkles" className="h-4 w-4 text-brand" /> {tx('Publicar huecos')}
        </button>
      )}
      <button type="button" onClick={onNew} className="pn-btn" data-tour="fab">
        <Icon name="plus" className="h-4 w-4" /> {tx('Nueva cita')}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// La cuadrícula: horas a la izquierda y una columna por profesional

function Grid({ isToday, list, slots, team, who, closedSlots, absences, day, closedDay, selected, onOpen, onPick }: {
  isToday: boolean
  list: Appointment[]
  slots: { slot: string; available: boolean }[]
  team: Staff[]
  who: string
  closedSlots: ClosedSlot[]
  absences: Absence[]
  day: string
  closedDay: string | null | false
  selected: string | null
  onOpen: (a: Appointment) => void
  onPick: (time: string, staffId: string | null) => void
}) {
  const { business } = usePanel()
  const tz = business.timezone
  const [now, setNow] = useState(() => serverNow())
  useEffect(() => {
    if (!isToday) return
    const id = window.setInterval(() => setNow(serverNow()), 60_000)
    return () => window.clearInterval(id)
  }, [isToday])

  const shown = list.filter((a) => a.status !== 'cancelada')
  const cols: Col[] = useMemo(() => {
    if (!team.length) return [{ id: null, name: business.name, photo: business.logo_url, list: shown }]
    const ids = new Set(team.map((s) => s.id))
    const out: Col[] = team.filter((s) => !who || s.id === who).map((s) => ({ id: s.id, name: s.name, photo: s.photo_url, list: shown.filter((a) => a.staff_id === s.id) }))
    const loose = shown.filter((a) => !a.staff_id || !ids.has(a.staff_id))
    if (loose.length && !who) out.push({ id: null, name: tx('Sin asignar'), photo: null, list: loose })
    return out
  }, [team, who, shown, business.name, business.logo_url])

  const blocks = layoutDay(shown, tz)
  const bounds = dayBounds(slots, blocks)
  const step = slotStep(slots)

  if (!bounds) {
    return (
      <div className="card px-6 py-12 text-center">
        <p className="font-semibold">{closedDay !== false ? tx('Este día está cerrado') : tx('Este día no tienes horario abierto')}</p>
        {closedDay && <p className="mt-1 text-sm text-slate-500">{closedDay}</p>}
        <p className="mt-1 text-sm text-slate-500">{tx('Puedes cambiarlo en Mi página → Horario.')}</p>
      </div>
    )
  }

  const span = bounds.end - bounds.start
  const height = span * PX
  const hours: number[] = []
  for (let m = bounds.start; m <= bounds.end; m += 60) hours.push(m)
  const nowMin = minuteOf(new Date(now), tz)
  const showNow = isToday && nowMin >= bounds.start && nowMin <= bounds.end
  const freeSet = new Set(slots.filter((s) => s.available).map((s) => toMin(s.slot)))
  const top = (m: number) => (m - bounds.start) * PX

  const away = (c: Col) => (team.length ? absences.filter((x) => x.staff_id === c.id) : [])

  const pick = (e: MouseEvent<HTMLDivElement>, col: Col) => {
    if ((e.target as HTMLElement).closest('[data-appt]')) return
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const m = bounds.start + Math.floor(y / PX / step) * step
    if (m < bounds.start || m >= bounds.end) return
    onPick(fromMin(m), col.id ?? (team.length ? OWNER : null))
  }

  return (
    <div className="card overflow-hidden p-0 sm:p-0">
      {/* Un solo desplazamiento para la cabecera y las horas: con mucho equipo, cada nombre sigue sobre su columna */}
      <div className="max-h-[calc(100dvh-170px)] min-h-[420px] overflow-auto">
      <div style={{ minWidth: 56 + cols.length * 170 }}>
      {/* Cabecera: quién y lo ocupado que está */}
      <div className="sticky top-0 z-30 flex border-b border-slate-200 bg-white">
        <div className="sticky left-0 z-10 w-14 shrink-0 bg-white" />
        {cols.map((c) => {
          const busy = c.list.filter(isActive).reduce((s, a) => s + Math.max(0, (new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()) / 60000), 0)
          const pct = Math.min(100, Math.round((busy / span) * 100))
          return (
            <div key={c.id || 'x'} className="flex min-w-[170px] flex-1 items-center gap-2.5 border-l border-slate-100 px-3 py-2.5">
              <Avatar name={c.name} photo={c.photo} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{c.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="pn-bar h-1 flex-1 overflow-hidden rounded-full bg-slate-100"><i className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></span>
                  <span className="text-[11px] tabular-nums text-slate-500">{tn(c.list.filter(isActive).length, '{n} cita', '{n} citas')}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

        <div className="relative flex" style={{ height: height + 8 }}>
          {/* Horas */}
          <div className="sticky left-0 z-20 w-14 shrink-0 bg-white">
            {hours.map((m) => (
              <span key={m} className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-slate-500" style={{ top: top(m) + 4 }}>{hourLabel(m)}</span>
            ))}
          </div>
          {cols.map((c) => {
            const laid = layoutDay(c.list, tz)
            return (
              <div
                key={c.id || 'x'}
                className="pn-col relative min-w-[170px] flex-1 cursor-pointer border-l border-slate-100"
                style={{ height: height + 8 } as CSSProperties}
                onClick={(e) => pick(e, c)}
                title={tx('Toca un hueco para apuntar una cita')}
              >
                {hours.map((m) => <span key={m} className="pointer-events-none absolute inset-x-0 border-t border-slate-100" style={{ top: top(m) + 4 }} />)}
                {/* Huecos libres del negocio: un leve brillo al pasar */}
                {[...freeSet].filter((m) => m >= bounds.start && m < bounds.end).map((m) => (
                  <span key={m} className="pn-free pointer-events-none absolute inset-x-1 rounded-md" style={{ top: top(m) + 4, height: step * PX - 2 }} />
                ))}
                {/* Descansos y horas bloqueadas */}
                {closedSlots.map((s) => {
                  const a = Math.max(toMin(s.start_time.slice(0, 5)), bounds.start)
                  const b = Math.min(toMin(s.end_time.slice(0, 5)), bounds.end)
                  if (b <= a) return null
                  return (
                    <div key={s.id} data-appt className="pn-rest absolute inset-x-1 flex items-start rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500" style={{ top: top(a) + 4, height: (b - a) * PX - 2 }}>
                      {s.reason || tx('Descanso')}
                    </div>
                  )
                })}
                {/* Ausencias de esta persona: se puede tocar encima, el dueño decide */}
                {away(c).map((x) => {
                  const r = awayRange(x, day)
                  const a = Math.max(r?.start ?? 0, bounds.start)
                  const b = Math.min(r?.end ?? 0, bounds.end)
                  if (b <= a) return null
                  return (
                    <div key={x.id} className="pn-rest pointer-events-none absolute inset-x-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500" style={{ top: top(a) + 4, height: (b - a) * PX - 2 }}>
                      {tx('No está')}{x.reason && ` · ${x.reason}`}
                    </div>
                  )
                })}
                {laid.map((bk) => (
                  <Block key={bk.a.id} b={bk} top={top(bk.start) + 4} h={Math.max((bk.end - bk.start) * PX - 3, 22)} selected={selected === bk.a.id} onOpen={onOpen} />
                ))}
              </div>
            )
          })}
          {showNow && (
            <div className="pointer-events-none absolute left-14 right-0 z-10" style={{ top: top(nowMin) + 4 }}>
              <span className="absolute -left-1 -top-[4px] h-2 w-2 rounded-full bg-brand" />
              <span className="block border-t-2 border-brand" />
            </div>
          )}
        </div>
      </div>
      </div>
      <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
        {tx('Toca un hueco vacío para apuntar una cita a esa hora.')}
        <span className="ml-3 inline-flex items-center gap-1.5"><i className="pn-key pn-key-ok" />{tx('Confirmada')}</span>
        <span className="ml-3 inline-flex items-center gap-1.5"><i className="pn-key pn-key-pend" />{tx('Por confirmar')}</span>
        <span className="ml-3 inline-flex items-center gap-1.5"><i className="pn-key pn-key-done" />{tx('Hecha')}</span>
        <span className="ml-3 inline-flex items-center gap-1.5"><i className="pn-key pn-rest" />{tx('Descanso')}</span>
      </p>
    </div>
  )
}

function Block({ b, top, h, selected, onOpen }: { b: ReturnType<typeof layoutDay>[number]; top: number; h: number; selected: boolean; onOpen: (a: Appointment) => void }) {
  const { business } = usePanel()
  const a = b.a
  const tz = business.timezone
  const unmarked = isUnmarked(a)
  const kind = a.status === 'completada' ? 'done' : a.status === 'no_asistio' ? 'miss' : a.status === 'pendiente' ? 'pend' : 'ok'
  const width = 100 / b.lanes
  return (
    <button
      type="button"
      data-appt
      onClick={() => onOpen(a)}
      className={`pn-appt pn-appt-${kind} absolute overflow-hidden rounded-lg px-2 py-1 text-left ${selected ? 'pn-appt-sel' : ''}`}
      style={{ top, height: h, left: `calc(${b.lane * width}% + 4px)`, width: `calc(${width}% - 8px)` }}
      aria-label={`${timeOf(a.starts_at, tz, true)} · ${a.customer_name}`}
    >
      <span className="flex items-center gap-1.5">
        <span className="truncate text-[13px] font-semibold">{a.customer_name}</span>
        {kind === 'done' && <Icon name="check" className="h-3.5 w-3.5 shrink-0" />}
        {kind === 'pend' && !unmarked && <span className="shrink-0 rounded-full px-1.5 text-[10px] font-bold uppercase tracking-wide pn-tag">{tx('Por confirmar')}</span>}
        {unmarked && <span className="shrink-0 rounded-full px-1.5 text-[10px] font-bold uppercase tracking-wide pn-tag">{tx('¿Vino?')}</span>}
      </span>
      {h > 34 && <span className="block truncate text-[11.5px] opacity-80">{timeOf(a.starts_at, tz, true)} · {servicesText(a)}</span>}
    </button>
  )
}

function Avatar({ name, photo, size = 30 }: { name: string; photo: string | null; size?: number }) {
  if (photo) return <img src={photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold" style={{ width: size, height: size }}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

// ---------------------------------------------------------------------------------------------------
// «Tu día»: lo de hoy, lo que te toca hacer y tu enlace

export function YourDay({ list, unmarked, canWhatsApp, onOpen, onConfirm, onCame, onNoShow, demo }: {
  list: Appointment[] | null
  unmarked: Appointment[]
  canWhatsApp: boolean
  onOpen: (a: Appointment) => void
  onConfirm: (a: Appointment) => void
  onCame: (a: Appointment) => void
  onNoShow: (a: Appointment) => void
  demo: boolean
}) {
  const { business, staff } = usePanel()
  const tz = business.timezone
  const today = todayKey(tz)
  const [remind, setRemind] = useState(false)
  if (!list) return <div className="card h-80 animate-pulse" />

  const now = serverNow()
  const todays = list.filter((a) => dateKey(a.starts_at, tz) === today && isActive(a))
  const tomorrows = list.filter((a) => dateKey(a.starts_at, tz) === addDays(today, 1) && isActive(a))
  const pending = list.filter((a) => a.status === 'pendiente' && new Date(a.ends_at).getTime() > now)
  const expected = todays.reduce((s, a) => s + Number(a.total), 0)
  const done = todays.filter((a) => a.status === 'completada').reduce((s, a) => s + charged(a), 0)
  const current = todays.find((a) => new Date(a.starts_at).getTime() <= now && new Date(a.ends_at).getTime() > now)
  const next = todays.find((a) => new Date(a.starts_at).getTime() > now)
  const staffName = (a: Appointment) => staff.find((s) => s.id === a.staff_id)?.name
  const url = publicUrl(business.slug)
  const toDo = pending.length + unmarked.length + (canWhatsApp && tomorrows.length > 0 ? 1 : 0)

  const line = (a: Appointment) => (
    <button type="button" onClick={() => onOpen(a)} className="min-w-0 flex-1 text-left">
      <span className="block truncate text-sm font-semibold">{a.customer_name}</span>
      <span className="block truncate text-xs text-slate-500">
        {dateKey(a.starts_at, tz) === today ? tx('Hoy') : dayTitle(dateKey(a.starts_at, tz))}, {timeOf(a.starts_at, tz, true)} · {servicesText(a)}
      </span>
    </button>
  )

  return (
    <div className="space-y-3">
      <section className="card space-y-3" data-tour="resumen">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-extrabold tracking-tight">{tx('Tu día')}</h2>
          <span className="text-xs text-slate-500">{dayTitle(today)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">{tx('Citas')}</p>
            <p className="text-xl font-extrabold tabular-nums">{todays.length}</p>
            {pending.length > 0 && <p className="text-xs font-semibold text-amber-700">{tn(pending.length, '{n} por confirmar', '{n} por confirmar')}</p>}
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">{tx('Ingresos')}</p>
            <p className="truncate text-xl font-extrabold tabular-nums">{money(expected, business.currency)}</p>
            <p className="text-xs text-slate-500">{tx('previstos')}</p>
          </div>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-slate-500">
            <span>{tx('Cobrado')} <b className="text-slate-900">{money(done, business.currency)}</b></span>
            <span>{expected > 0 ? `${Math.min(100, Math.round((done / expected) * 100))}%` : '—'}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <i className="block h-full rounded-full bg-emerald-400" style={{ width: `${expected > 0 ? Math.min(100, (done / expected) * 100) : 0}%` }} />
          </div>
        </div>
        {(current || next) && (
          <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm">
            {current && (
              <button type="button" onClick={() => onOpen(current)} className="flex w-full items-center gap-2 text-left">
                <span className="w-[72px] shrink-0 text-xs font-bold uppercase tracking-wide text-brand">{tx('Ahora')}</span>
                <span className="truncate"><b>{current.customer_name}</b>{staffName(current) ? ` · ${staffName(current)}` : ''}</span>
              </button>
            )}
            {next && (
              <button type="button" onClick={() => onOpen(next)} className="flex w-full items-center gap-2 text-left">
                <span className="w-[72px] shrink-0 text-xs font-bold tabular-nums text-slate-500">{timeOf(next.starts_at, tz, true)}</span>
                <span className="truncate"><b>{next.customer_name}</b>{staffName(next) ? ` · ${staffName(next)}` : ''}</span>
              </button>
            )}
          </div>
        )}
      </section>

      <section className="card space-y-2.5">
        <h3 className="flex items-center justify-between font-bold">
          {tx('Pendiente de ti')}
          {toDo > 0 && <span className="rounded-full bg-brand/10 px-2 text-xs font-bold text-brand">{toDo}</span>}
        </h3>
        {toDo === 0 && <p className="text-sm text-slate-500">{tx('Nada por ahora. Todo al día.')}</p>}
        {pending.map((a, i) => (
          <div key={a.id} className="flex items-center gap-2">
            <span aria-hidden className="h-8 w-1 shrink-0 rounded-full bg-amber-400" />
            {line(a)}
            <Button size="sm" onClick={() => onConfirm(a)} data-tour={i === 0 ? 'confirm' : undefined}>{tx('Confirmar')}</Button>
          </div>
        ))}
        {unmarked.length > 0 && (
          <>
            <p className="pt-1 text-xs font-bold uppercase tracking-wide text-slate-500">{tx('¿Vinieron?')}</p>
            {unmarked.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center gap-2">
                {line(a)}
                <Button size="sm" variant="secondary" onClick={() => onCame(a)}>{tx('Vino')}</Button>
                <Button size="sm" variant="ghost" onClick={() => onNoShow(a)}>{tx('No')}</Button>
              </div>
            ))}
            {unmarked.length > 5 && <p className="text-xs text-slate-500">{tx('y {n} más', { n: unmarked.length - 5 })}</p>}
          </>
        )}
        {canWhatsApp && tomorrows.length > 0 && !demo && (
          remind ? <TomorrowReminders list={tomorrows} onClose={() => setRemind(false)} /> : (
            <button type="button" onClick={() => setRemind(true)} className="flex w-full items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-left">
              <WhatsAppIcon className="h-5 w-5 shrink-0 text-[#25D366]" />
              <span className="min-w-0 flex-1 text-sm">
                <b>{tx('Avisar a los de mañana')}</b>
                <span className="block text-xs text-slate-500">{tn(tomorrows.length, '{n} cita', '{n} citas')}</span>
              </span>
              <Icon name="chevron" className="h-4 w-4 text-slate-400" />
            </button>
          )
        )}
      </section>

      <section className="card space-y-2.5">
        <h3 className="font-bold">{tx('Tu enlace para reservar')}</h3>
        <p className="truncate rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs">{url.replace(/^https?:\/\//, '')}</p>
        <div className="flex gap-2">
          <CopyButton text={url} />
          <LinkButton href={shareLink(tx('Reserva tu cita en {name} aquí: {url}', { name: business.name, url }))} variant="whatsapp" size="sm" newTab>
            <WhatsAppIcon className="h-4 w-4" /> {tx('Compartir')}
          </LinkButton>
        </div>
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// La ficha de la cita, en el sitio de «Tu día»

export function Ficha({ a, onClose, onConfirm, onCharge, onMove, onNoShow, onCancel, onFull, onChanged, bare = false }: {
  a: Appointment
  /** Dentro de una ventana (móvil): sin tarjeta, sin nombre repetido ni botón de cerrar propio */
  bare?: boolean
  onClose: () => void
  onConfirm: () => void
  onCharge: () => void
  onMove: () => void
  onNoShow: () => void
  onCancel: () => void
  onFull: () => void
  /** Cambió algo de la cita (se usó su premio de fidelidad) */
  onChanged: () => void
}) {
  const { business, staff, status } = usePanel()
  const tz = business.timezone
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const unmarked = isUnmarked(a)
  const open = a.status === 'pendiente' || a.status === 'confirmada'
  const who = staff.find((s) => s.id === a.staff_id)
  const canWhatsApp = hasModule(status.effective_plan, 'whatsapp') && a.customer_phone.length >= 8
  const msg: MessageKind = a.status === 'pendiente' ? 'confirmar' : a.status === 'completada' ? 'gracias' : 'recordatorio'
  const msgLabel = { confirmar: tx('Confirmar por WhatsApp'), recordatorio: tx('Recordar por WhatsApp'), gracias: tx('Dar las gracias'), retraso: '', cancelacion: '' }[msg]
  const run = async (f: () => void | Promise<void>) => {
    setBusy(true)
    await f()
    setBusy(false)
  }

  return (
    <section className={bare ? 'space-y-4' : 'card space-y-4'}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {!bare && <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx('Cita')}</p>}
          {!bare && <h2 className="truncate text-lg font-extrabold tracking-tight">{a.customer_name}</h2>}
          <p className="text-sm font-semibold text-brand">{dayTitle(dateKey(a.starts_at, tz))} · {timeOf(a.starts_at, tz, true)} – {timeOf(a.ends_at, tz, true)}</p>
          {who && <p className="text-sm text-slate-500">{tx('Con')} <b className="text-slate-800">{who.name}</b></p>}
        </div>
        {!bare && <button type="button" onClick={onClose} className="pn-ibtn -mr-2 -mt-2" aria-label={tx('Volver a Tu día')}><Icon name="x" className="h-4 w-4" /></button>}
      </div>

      <div className="rounded-xl bg-slate-50 p-3 text-sm">
        {(a.appointment_services || []).map((s, i) => (
          <div key={i} className="flex justify-between py-0.5"><span>{s.name}</span><span className="tabular-nums">{price(s.price, business.currency, a.usd_rate)}</span></div>
        ))}
          {Number(a.loyalty_discount) > 0 && (
            <div className="flex justify-between py-0.5 text-sm text-emerald-800">
              <span>{tx('Premio de fidelidad')}</span>
              <span>−{price(Number(a.loyalty_discount), business.currency, a.usd_rate)}</span>
            </div>
          )}
        <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 font-bold"><span>{tx('Total')}</span><span className="tabular-nums">{price(a.total, business.currency, a.usd_rate)}</span></div>
      </div>

      {/* Lo principal según cómo esté */}
      {a.status === 'pendiente' && !unmarked && <Button block onClick={() => run(onConfirm)} loading={busy}>{tx('Confirmar')}</Button>}
      {(a.status === 'confirmada' || unmarked) && <Button block onClick={onCharge}>{unmarked ? tx('Vino: cobrar') : tx('Cobrar')}</Button>}
      {a.status === 'completada' && (
        <p className="flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-2.5 text-sm font-bold text-emerald-800">
          <Icon name="check" className="h-4 w-4" /> {tx('Cobrada')} · {money(charged(a), business.currency)}
        </p>
      )}
      {a.status === 'no_asistio' && <p className="rounded-xl bg-slate-50 py-2.5 text-center text-sm font-semibold text-slate-500">{tx('No vino')}</p>}

      <div className="grid grid-cols-2 gap-2">
        {canWhatsApp && (
          <LinkButton href={waLink(a.customer_phone, buildMessage(msg, a, business))} variant="whatsapp" size="sm" newTab className="col-span-2">
            <WhatsAppIcon className="h-4 w-4" /> {msgLabel}
          </LinkButton>
        )}
        {open && <Button size="sm" variant="secondary" onClick={onMove}>{tx('Mover')}</Button>}
        {open && <Button size="sm" variant="secondary" onClick={() => run(onNoShow)} disabled={busy}>{tx('No vino')}</Button>}
        {open && !sure && <Button size="sm" variant="ghost" className="col-span-2 text-red-600" onClick={() => setSure(true)}>{tx('Cancelar cita')}</Button>}
        {open && sure && (
          <div className="col-span-2 flex items-center gap-2 rounded-xl bg-red-50 p-2 text-sm text-red-800">
            <span className="flex-1">{tx('¿Cancelar la cita de {name}?', { name: a.customer_name.split(' ')[0] })}</span>
            <Button size="sm" variant="danger" onClick={() => run(onCancel)} loading={busy}>{tx('Sí, cancelar')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setSure(false)}>{tx('No')}</Button>
          </div>
        )}
      </div>

      {a.customer_note && (
        <div className="text-sm"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx('Nota del cliente')}</p><p className="mt-0.5">{a.customer_note}</p></div>
      )}
      {a.internal_note && (
        <div className="text-sm"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{tx('Tu nota')}</p><p className="mt-0.5">{a.internal_note}</p></div>
      )}

      <button type="button" onClick={onFull} className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold hover:bg-slate-50">
        {tx('Ver ficha completa')} <Icon name="chevron" className="h-4 w-4 text-slate-400" />
      </button>
      <LoyaltyBox phone={a.customer_phone} appointment={a} onChanged={onChanged} />
    </section>
  )
}
