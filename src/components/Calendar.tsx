import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { addDays, dayTitle, MONTHS, time12, WEEKDAYS_SHORT, weekdayOf } from '../lib/format'
import { supabase } from '../lib/supabase'
import { errorMessage } from '../lib/errors'
import { Alert, LoadError, Spinner } from './ui'
import { t } from '../lib/i18n'

interface CalendarProps {
  today: string
  maxDays: number
  isOpen: (key: string) => boolean
  value: string | null
  onChange: (key: string) => void
  /** Días con algún turno libre (día → primera hora libre). Si se pasa, los días abiertos que no
      están se ven "Lleno" (se pueden tocar igual, para la lista de espera). Sin él, no se marca nada */
  available?: Map<string, string> | null
  /** Primer día de la semana: 1 = lunes (Cuba, España), 0 = domingo (Estados Unidos y casi toda América) */
  weekStart?: 0 | 1
  /** Los días llenos se pueden tocar (para apuntarse a la lista de espera). Si no, quedan bloqueados */
  fullTappable?: boolean
}

/** Calendario mensual. Bloquea días pasados, cerrados y fuera del rango. */
export function Calendar({ today, maxDays, isOpen, value, onChange, available, weekStart = 1, fullTappable = true }: CalendarProps) {
  const last = addDays(today, maxDays)
  const [month, setMonth] = useState(() => (value || today).slice(0, 7))

  const days = useMemo(() => {
    const first = `${month}-01`
    const offset = (weekdayOf(first) - weekStart + 7) % 7
    const cells: (string | null)[] = Array.from({ length: offset }, () => null)
    let d = first
    while (d.slice(0, 7) === month) {
      cells.push(d)
      d = addDays(d, 1)
    }
    return cells
  }, [month, weekStart])

  const [y, m] = month.split('-').map(Number)
  const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
  const nextMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
  const canPrev = prevMonth >= today.slice(0, 7)
  const canNext = nextMonth <= last.slice(0, 7)

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => setMonth(prevMonth)}
          className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          aria-label={t('Mes anterior')}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <span className="font-semibold capitalize">{MONTHS[m - 1]} {y}</span>
        <button
          type="button"
          disabled={!canNext}
          onClick={() => setMonth(nextMonth)}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          aria-label={t('Mes siguiente')}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">
        {(weekStart === 0 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0]).map((w) => (
          <div key={w} className="py-1">{WEEKDAYS_SHORT[w]}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d, i) => {
          if (!d) return <div key={`e${i}`} />
          const unavailable = d < today || d > last || !isOpen(d)
          const selected = d === value
          // Solo se sabe si está lleno cuando llegó la disponibilidad (available)
          const full = !unavailable && !!available && !available.has(d)
          const free = !unavailable && !!available?.has(d)
          const disabled = unavailable || (full && !fullTappable)
          const isToday = d === today
          return (
            <button
              key={d}
              type="button"
              disabled={disabled}
              onClick={() => onChange(d)}
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={`${dayTitle(d)}${full ? `, ${t('lleno')}` : ''}`}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-semibold transition sm:aspect-auto sm:h-12 ${
                selected
                  ? 'bg-brand text-white shadow'
                  : unavailable
                    ? 'text-slate-400' /* pasado o cerrado: tenue, sin tachar (menos ruido) */
                    : full
                      ? 'bg-slate-100 text-slate-500 hover:bg-slate-200/70'
                      : 'bg-white text-slate-900 ring-1 ring-slate-300 hover:ring-brand'
              }`}
            >
              <span className={isToday && !selected ? 'underline decoration-2 underline-offset-4' : ''}>{Number(d.slice(8))}</span>
              {free && <span className={`absolute bottom-1.5 h-1 w-1 rounded-full ${selected ? 'bg-[#fff]' : 'bg-brand'}`} aria-hidden />}
              {full && !selected && <span className="absolute bottom-0.5 text-[11px] font-semibold leading-none text-slate-600" aria-hidden>{t('Lleno')}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface SlotPickerProps {
  slug: string
  date: string
  duration: number
  value: string | null
  onChange: (slot: string) => void
  /** Solo los huecos de este profesional (sin él: cualquiera libre) */
  staff?: string | null
  /** Solo se cuenta libre quien pueda hacer estos servicios (ver Equipo) */
  serviceIds?: string[]
  /** Se muestra debajo del aviso cuando el día está lleno (ej. lista de espera) */
  whenFull?: ReactNode
  /** Al editar una cita: su propio hueco no cuenta como ocupado */
  excludeToken?: string
}

/** Turnos de un día, con los ocupados bloqueados */
export function SlotPicker({ slug, date, duration, value, onChange, staff, serviceIds, whenFull, excludeToken }: SlotPickerProps) {
  const [slots, setSlots] = useState<{ slot: string; available: boolean }[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setSlots(null)
    setError(null)
    supabase
      .rpc('get_available_slots', {
        p_slug: slug, p_date: date, p_duration: duration, p_staff: staff || null,
        p_service_ids: serviceIds && serviceIds.length > 0 ? serviceIds : null,
        ...(excludeToken ? { p_exclude_token: excludeToken } : {}),
      })
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setError(errorMessage(error))
        else setSlots((data as { slot: string; available: boolean }[]) || [])
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- serviceIds se compara por contenido, no por referencia
  }, [slug, date, duration, staff, serviceIds?.join(','), excludeToken, attempt])

  // Sin conexión (o se cortó): se dice y se puede reintentar sin perder lo ya elegido
  if (error) return <LoadError what={t('las horas libres')} detail={error} onRetry={() => setAttempt((n) => n + 1)} />
  if (!slots) return <div className="flex justify-center py-6 text-slate-400"><Spinner /></div>
  if (!slots.some((s) => s.available)) {
    return (
      <div className="space-y-3">
        <Alert kind="warning">{t('No quedan turnos libres este día. Prueba con otro día.')}</Alert>
        {slots.length > 0 && whenFull}
      </div>
    )
  }
  const button = (s: { slot: string; available: boolean }) => (
    <button
      key={s.slot}
      type="button"
      disabled={!s.available}
      onClick={() => onChange(s.slot)}
      aria-pressed={value === s.slot}
      className={`min-h-11 rounded-xl px-2 py-3 text-sm font-semibold tabular-nums transition ${
        value === s.slot
          ? 'bg-brand text-white shadow'
          : s.available
            ? 'bg-white text-slate-800 ring-1 ring-slate-200 hover:ring-brand'
            : 'bg-slate-100 text-slate-500 line-through'
      }`}
    >
      {time12(s.slot)}
    </button>
  )
  // Con muchos turnos, agrupados por mañana, tarde y noche: se encuentra antes la hora que viene bien
  const groups = slotGroups(slots)
  if (slots.length <= 6 || groups.length < 2) {
    return <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map(button)}</div>
  }
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.label}>
          <h3 className="mb-2 text-sm font-semibold text-slate-600">{g.label}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{g.slots.map(button)}</div>
        </div>
      ))}
    </div>
  )
}

/** Turnos repartidos en mañana (antes de las 12), tarde (12 a 18) y noche (desde las 18), sin grupos vacíos */
function slotGroups(slots: { slot: string; available: boolean }[]) {
  const hour = (s: string) => Number(s.slice(0, 2))
  return [
    { label: t('Por la mañana'), slots: slots.filter((s) => hour(s.slot) < 12) },
    { label: t('Por la tarde'), slots: slots.filter((s) => hour(s.slot) >= 12 && hour(s.slot) < 18) },
    { label: t('Por la noche'), slots: slots.filter((s) => hour(s.slot) >= 18) },
  ].filter((g) => g.slots.length > 0)
}
