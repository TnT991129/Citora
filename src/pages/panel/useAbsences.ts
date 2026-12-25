import { useEffect, useMemo, useState } from 'react'
import { hasModule } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import { awayRange, type Absence } from '../../lib/absences'
import { usePanel } from './context'

/** Quién está fuera ese día (todo o unas horas). Sin equipo, nada: ahí se usan los días cerrados. */
export function useAbsences(day: string, refresh = 0): Absence[] {
  const { status, staff, tutorial } = usePanel()
  const on = Boolean(day) && !tutorial.active && hasModule(status.effective_plan, 'empleados') && staff.some((s) => s.active)
  const [list, setList] = useState<Absence[]>([])
  useEffect(() => {
    if (!on) return setList([])
    let alive = true
    // Una base sin esta tabla da error: entonces no hay ausencias
    supabase.from('staff_absences').select('*').lte('first_day', day).gte('last_day', day)
      .then(({ data }) => alive && setList((data as Absence[]) || []), () => {})
    return () => {
      alive = false
    }
  }, [on, day, refresh])
  // Al cambiar de día no enseña las del anterior; al recargar el mismo no parpadea
  return useMemo(() => list.filter((a) => awayRange(a, day)), [list, day])
}
