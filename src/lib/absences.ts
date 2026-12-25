import { addDays, longDate, time12, toMin } from './format'
import { t } from './i18n'

/** Una ausencia de alguien del equipo (staff_id null = el dueño). Sin horas: días enteros; end_time null = hasta el final del día */
export interface Absence {
  id: string
  staff_id?: string | null
  first_day: string
  last_day: string
  start_time: string | null
  end_time: string | null
  reason: string | null
  by_staff: boolean
  /** Citas por atender que siguen dentro */
  appointments?: { id: string; customer_name: string; starts_at: string }[]
}

/** Minutos del día en que está fuera, o null si ese día está */
export function awayRange(a: Absence, day: string): { start: number; end: number } | null {
  if (day < a.first_day || day > a.last_day) return null
  return { start: a.start_time ? toMin(a.start_time.slice(0, 5)) : 0, end: a.end_time ? toMin(a.end_time.slice(0, 5)) : 24 * 60 }
}

/** La ausencia que se pisa con una cita de ese día, a esa hora y de esos minutos (como _staff_away) */
export function awayAt(list: Absence[], staffId: string | null, day: string, time: string, minutes: number): Absence | undefined {
  const from = toMin(time)
  return list.find((a) => {
    const r = (a.staff_id ?? null) === staffId ? awayRange(a, day) : null
    return r !== null && from < r.end && from + minutes > r.start
  })
}

/** "todo el día", "desde las 3:00 p.m." o "de 1:00 p.m. a 3:00 p.m." */
export function awayHours(a: Pick<Absence, 'start_time' | 'end_time'>): string {
  if (!a.start_time) return t('todo el día')
  const from = time12(a.start_time.slice(0, 5))
  return a.end_time ? t('de {from} a {to}', { from, to: time12(a.end_time.slice(0, 5)) }) : t('desde las {from}', { from })
}

/** "lunes 5 de octubre" o "del lunes 5 de octubre al viernes 9 de octubre" */
export function awayDays(a: Pick<Absence, 'first_day' | 'last_day'>): string {
  return a.first_day === a.last_day ? longDate(a.first_day) : t('del {from} al {to}', { from: longDate(a.first_day), to: longDate(a.last_day) })
}

/** Atajos del formulario: hoy, mañana o esta semana (7 días desde hoy) */
export const quickDays = (today: string) => [
  { label: t('Hoy'), first: today, last: today },
  { label: t('Mañana'), first: addDays(today, 1), last: addDays(today, 1) },
  { label: t('Una semana'), first: today, last: addDays(today, 6) },
]
