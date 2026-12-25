// Ausencias de una persona: vacaciones (días enteros) o unas horas ("hoy sale a las 3"). La misma
// lista para el dueño (Equipo) y para la propia persona con su enlace: cambia a qué función se llama.
import { useEffect, useState } from 'react'
import { awayDays, awayHours, quickDays, type Absence } from '../lib/absences'
import { errorMessage } from '../lib/errors'
import { dateKey, shortDate, timeOf, todayKey } from '../lib/format'
import { t, tn } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { Alert, Button, Spinner, flash } from './ui'

export type AbsencesOf = { token: string } | { staffId: string | null }

export function Absences({ of, tz, onOpen, reload = 0 }: {
  of: AbsencesOf
  tz: string
  /** Tocar una de las citas que quedan dentro (el dueño: para pasarla a otra persona) */
  onOpen?: (appointmentId: string) => void
  /** Cambia para volver a pedir la lista */
  reload?: number
}) {
  const today = todayKey(tz)
  const token = 'token' in of ? of.token : null
  const staffId = 'staffId' in of ? of.staffId : null
  const [list, setList] = useState<Absence[] | null>(null)
  const [first, setFirst] = useState(today)
  const [last, setLast] = useState(today)
  const [hours, setHours] = useState(false)
  const [start, setStart] = useState('15:00')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const ask = token ? supabase.rpc('staff_portal_absences', { p_token: token }) : supabase.rpc('owner_absences', { p_staff: staffId })
    ask.then(({ data, error }) => {
      if (!alive) return
      if (error) setError(errorMessage(error))
      else setList((data as Absence[]) || [])
    })
    return () => {
      alive = false
    }
  }, [token, staffId, reload])

  const add = async () => {
    if (!first || !last || last < first) return setError(t('El último día no puede ser antes del primero.'))
    if (hours && !start) return setError(t('Pon desde qué hora no está.'))
    if (hours && end && end <= start) return setError(t('La hora de volver tiene que ser después de la de salir.'))
    setBusy('add')
    setError(null)
    const when = { p_first: first, p_last: last, p_start: hours ? start : null, p_end: hours && end ? end : null, p_reason: reason.trim() || null }
    const { data, error } = await (token
      ? supabase.rpc('staff_portal_add_absence', { p_token: token, ...when })
      : supabase.rpc('owner_add_absence', { p_staff: staffId, ...when }))
    setBusy(null)
    if (error) return setError(errorMessage(error))
    setList(data as Absence[])
    setReason('')
    flash(t('Ausencia guardada: en ese tiempo no se puede reservar'))
  }

  const remove = async (id: string) => {
    setBusy(id)
    setError(null)
    const { data, error } = await (token
      ? supabase.rpc('staff_portal_remove_absence', { p_token: token, p_id: id })
      : supabase.rpc('owner_remove_absence', { p_id: id }))
    setBusy(null)
    if (error) return setError(errorMessage(error))
    setList(data as Absence[])
    flash(t('Ausencia quitada'))
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl bg-slate-50 p-3">
        <div className="flex flex-wrap gap-2">
          {quickDays(today).map((q) => (
            <Pick key={q.label} on={first === q.first && last === q.last} onClick={() => { setFirst(q.first); setLast(q.last) }}>{q.label}</Pick>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0 text-sm text-slate-600">
            {t('Primer día')}
            <input type="date" className="input mt-1" min={today} value={first} onChange={(e) => { setFirst(e.target.value); if (last < e.target.value) setLast(e.target.value) }} />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            {t('Último día')}
            <input type="date" className="input mt-1" min={first || today} value={last} onChange={(e) => setLast(e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pick on={!hours} onClick={() => setHours(false)}>{t('Todo el día')}</Pick>
          <Pick on={hours} onClick={() => setHours(true)}>{t('Solo unas horas')}</Pick>
        </div>
        {hours && (
          <div>
            <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0 text-sm text-slate-600">
                {t('Desde')}
                <input type="time" className="input mt-1" value={start} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label className="min-w-0 text-sm text-slate-600">
                {t('Vuelve a las')}
                <input type="time" className="input mt-1" value={end} onChange={(e) => setEnd(e.target.value)} />
              </label>
            </div>
            <p className="mt-1 text-xs text-slate-500">{t('Si ya no vuelve ese día, deja vacía la segunda hora.')}</p>
          </div>
        )}
        <input className="input" value={reason} maxLength={120} placeholder={t('Motivo (opcional). Los clientes no lo ven')} aria-label={t('Motivo')} onChange={(e) => setReason(e.target.value)} />
        {error && <Alert>{error}</Alert>}
        <Button block onClick={add} loading={busy === 'add'}>{t('Guardar ausencia')}</Button>
      </div>

      {!list && !error && <div className="flex justify-center py-2 text-slate-400"><Spinner /></div>}
      {list?.length === 0 && <p className="text-sm text-slate-500">{t('No hay ausencias apuntadas.')}</p>}
      {list && list.length > 0 && (
        <ul className="space-y-2">
          {list.map((a) => (
            <li key={a.id} className="rounded-xl p-3 text-sm ring-1 ring-slate-200">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold first-letter:uppercase">{awayDays(a)}</p>
                  <p className="text-slate-500">{awayHours(a)}{a.reason && ` · ${a.reason}`}{!token && a.by_staff && ` · ${t('la puso con su enlace')}`}</p>
                </div>
                {(!token || a.by_staff)
                  ? <button type="button" disabled={busy === a.id} onClick={() => remove(a.id)} className="shrink-0 font-semibold text-red-600 disabled:opacity-50">{t('Quitar')}</button>
                  : <span className="shrink-0 text-xs text-slate-500">{t('La puso el negocio')}</span>}
              </div>
              {Boolean(a.appointments?.length) && (
                <div className="mt-2 rounded-lg bg-amber-50 p-2.5 text-amber-900">
                  <p className="font-semibold">{tn(a.appointments!.length, 'Hay {n} cita en ese tiempo', 'Hay {n} citas en ese tiempo')}</p>
                  <p>{onOpen ? t('No se cancelan solas: toca una para pasarla a otra persona o cambiarla de día.') : t('No se cancelan solas: cámbialas o avisa a esos clientes.')}</p>
                  <ul className={onOpen ? 'mt-1.5 max-h-72 space-y-1 overflow-y-auto p-px' : 'mt-1'}>
                    {a.appointments!.slice(0, onOpen ? undefined : 5).map((x) => {
                      const text = `${shortDate(dateKey(x.starts_at, tz))} · ${timeOf(x.starts_at, tz, true)} · ${x.customer_name}`
                      return (
                        <li key={x.id} className={onOpen ? undefined : 'truncate'}>
                          {onOpen ? <button type="button" onClick={() => onOpen(x.id)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left ring-1 ring-amber-200"><span className="min-w-0 truncate">{text}</span><b className="shrink-0">{t('Mover')}</b></button> : text}
                        </li>
                      )
                    })}
                  </ul>
                  {!onOpen && a.appointments!.length > 5 && <p>{t('y {n} más', { n: a.appointments!.length - 5 })}</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${on ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`}>
      {children}
    </button>
  )
}
