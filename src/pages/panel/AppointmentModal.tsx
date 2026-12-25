import { useEffect, useRef, useState } from 'react'
import { HelpTip } from '../../components/HelpTip'
import { Alert, Button, Field, LinkButton, Modal, Spinner, StatusBadge, WhatsAppIcon, flash } from '../../components/ui'
import { buildMessage, isUnmarked, MESSAGE_LABELS, type MessageKind } from '../../lib/appointments'
import { serverNow } from '../../lib/clockSkew'
import { errorMessage } from '../../lib/errors'
import { dateKey, duration, money, price, timeOf, dayTitle } from '../../lib/format'
import { hasPayment, owed, parseAmount, PAY_METHODS, payMethodLabel } from '../../lib/payment'
import { hasModule } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import type { Appointment, AppointmentSeries, AppointmentStatus, PayMethod } from '../../lib/types'
import { waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { OWNER } from './NewAppointment'
import { LoyaltyBox } from './LoyaltyBox'
import { t, tn } from '../../lib/i18n'

/** A quién se le puede pasar la cita a esa hora (ver owner_move_options); id null = el dueño */
interface MoveOption { id: string | null; name: string | null; busy: boolean; away: boolean; works: boolean; does: boolean }

export function AppointmentModal({ appointment, onClose, onChanged, complete, move: startMoving }: {
  appointment: Appointment
  onClose: () => void
  onChanged: () => void
  /** Abrir ya con el cobro de "Completada" (botón "Vino" de las citas sin marcar) */
  complete?: boolean
  /** Abrir ya con «Cambiar día, hora o persona» abierto (botón «Mover» de la agenda) */
  move?: boolean
}) {
  const { business, status, staff } = usePanel()
  const a = appointment
  const tz = business.timezone
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState(a.internal_note || '')
  const [moving, setMoving] = useState(Boolean(startMoving))
  const [newDate, setNewDate] = useState(dateKey(a.starts_at, tz))
  const [newTime, setNewTime] = useState(timeOf(a.starts_at, tz))
  // Con equipo también se puede pasar a otra persona (OWNER = el dueño)
  const hasTeam = hasModule(status.effective_plan, 'empleados') && staff.some((s) => s.active)
  const [newStaff, setNewStaff] = useState(a.staff_id || OWNER)
  const [people, setPeople] = useState<MoveOption[] | null>(null)
  const picked = people?.find((p) => (p.id || OWNER) === newStaff)
  const nameOf = (p: MoveOption) => p.name || (p.id ? '' : t('Yo'))
  const moveBox = useRef<HTMLDivElement>(null)
  // Al abrir desde «Mover» se baja hasta aquí; otra vez al cargar las personas, que lo hacen más alto
  const loaded = people !== null
  useEffect(() => {
    if (startMoving) moveBox.current?.scrollIntoView({ block: 'center' })
  }, [startMoving, loaded])
  useEffect(() => {
    if (!moving || !hasTeam || !newDate || !newTime) return
    let alive = true
    supabase.rpc('owner_move_options', { p_id: a.id, p_date: newDate, p_time: newTime }).then(({ data, error }) => {
      if (!alive) return
      if (error) setError(errorMessage(error))
      else setPeople((data as MoveOption[]) || [])
    })
    return () => {
      alive = false
    }
  }, [moving, hasTeam, a.id, newDate, newTime])
  // Cobro: 'completar' = se abre al pulsar Completada; 'cambiar' = corregir uno ya apuntado
  const [charging, setCharging] = useState<'completar' | 'cambiar' | null>(complete ? 'completar' : null)

  const minutes = (a.appointment_services || []).reduce((s, x) => s + x.duration_min, 0) ||
    Math.round((new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()) / 60000)
  const canWhatsApp = hasModule(status.effective_plan, 'whatsapp') && a.customer_phone.length >= 8
  // Ya pasó y no se ha marcado si vino: se pregunta (nunca se marca "No vino" sola)
  const unmarked = isUnmarked(a)

  const setStatus = async (s: AppointmentStatus) => {
    setBusy(s)
    setError(null)
    const { error } = await supabase.from('appointments').update({ status: s }).eq('id', a.id)
    setBusy(null)
    if (error) setError(errorMessage(error))
    else onChanged()
  }

  const saveNote = async () => {
    setBusy('note')
    const { error } = await supabase.from('appointments').update({ internal_note: note.trim() || null }).eq('id', a.id)
    setBusy(null)
    if (error) setError(errorMessage(error))
    else onChanged()
  }

  const move = async () => {
    setBusy('move')
    setError(null)
    const { error } = await (hasTeam
      ? supabase.rpc('owner_move_appointment', { p_id: a.id, p_staff: newStaff === OWNER ? null : newStaff, p_date: newDate, p_time: newTime })
      : supabase.rpc('owner_reschedule_appointment', { p_id: a.id, p_date: newDate, p_time: newTime }))
    setBusy(null)
    if (error) return setError(errorMessage(error))
    if (picked && newStaff !== (a.staff_id || OWNER)) flash(t('Cita pasada a {name}', { name: nameOf(picked) }))
    onChanged()
  }

  const messages: MessageKind[] =
    a.status === 'cancelada' ? ['cancelacion']
      : a.status === 'completada' ? ['gracias']
        : a.status === 'pendiente' ? ['confirmar', 'recordatorio', 'retraso', 'cancelacion']
          : ['recordatorio', 'retraso', 'gracias', 'cancelacion']

  return (
    <Modal open onClose={onClose} title={a.customer_name}>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-bold">{dayTitle(dateKey(a.starts_at, tz))}</p>
            <p className="font-semibold text-brand">{timeOf(a.starts_at, tz, true)} – {timeOf(a.ends_at, tz, true)} · {duration(minutes)}</p>
            {a.staff_id && staff.find((s) => s.id === a.staff_id) && (
              <p className="text-sm text-slate-600">{t('Con')}{' '}<b>{staff.find((s) => s.id === a.staff_id)!.name}</b></p>
            )}
            {Number(a.cleanup_min) > 0 && <p className="text-sm text-slate-500">{t('Después, {d} de limpieza', { d: duration(Number(a.cleanup_min)) })}</p>}
          </div>
          <span className="flex items-center gap-1.5">
            <StatusBadge status={unmarked ? 'sin_marcar' : a.status} />
            <HelpTip
              align="right"
              text={t('Pendiente: reservada por el cliente, falta confirmar. Confirmada: ya la aceptaste. Completada/No vino: después de la cita. Cancelada: ya no va. Si no la marcas, cuenta como que vino.')}
            />
          </span>
        </div>

        {a.series_id && <SeriesBox a={a} onStopped={onChanged} />}

        <div className="rounded-xl bg-slate-50 p-3">
          {(a.appointment_services || []).map((s, i) => (
            <div key={i} className="flex justify-between py-0.5 text-sm">
              <span>{s.name}</span>
              <span>{price(s.price, business.currency, a.usd_rate)}</span>
            </div>
          ))}
          {Number(a.loyalty_discount) > 0 && (
            <div className="flex justify-between py-0.5 text-sm text-emerald-800">
              <span>{t('Premio de fidelidad')}</span>
              <span>−{price(Number(a.loyalty_discount), business.currency, a.usd_rate)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 font-bold">
            <span>{t('Total')}</span>
            <span>{price(a.total, business.currency, a.usd_rate)}</span>
          </div>
        </div>

        <div className="text-sm">
          <p><span className="text-slate-500">{t('Teléfono:')}</span> <a href={`tel:+${a.customer_phone}`} className="font-semibold">{a.customer_phone || '—'}</a></p>
          {a.customer_email && <p className="mt-1"><span className="text-slate-500">{t('Correo:')}</span> <a href={`mailto:${a.customer_email}`} className="break-all font-semibold">{a.customer_email}</a></p>}
          {a.customer_note && <p className="mt-1"><span className="text-slate-500">{t('Nota del cliente:')}</span> {a.customer_note}</p>}
          <p className="mt-1 text-xs text-slate-400">{a.source === 'web' ? t('Reservó desde la web') : t('Cita añadida por ti')}{a.cancelled_by ? t(' · cancelada por {v}', { v: a.cancelled_by === 'cliente' ? t('el cliente') : 'ti' }) : ''}</p>
        </div>

        {error && !moving && <Alert>{error}</Alert>}

        {!charging && <LoyaltyBox phone={a.customer_phone} appointment={a} onChanged={onChanged} />}

        {/* Cobro: al completar, o lo ya cobrado de una cita completada */}
        {charging ? (
          <ChargeForm a={a} complete={charging === 'completar'} onCancel={() => setCharging(null)} onSaved={onChanged} />
        ) : a.status === 'completada' && (
          <PaymentSummary a={a} onEdit={() => setCharging('cambiar')} />
        )}

        {/* Estado */}
        {!charging && unmarked && (
          <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">
            {t('Esta cita ya pasó. ¿Vino {name}? Márcala para que tus cobros y estadísticas estén al día.', { name: a.customer_name.split(' ')[0] })}
          </p>
        )}
        {!charging && <div className="grid grid-cols-2 gap-2">
          {a.status === 'pendiente' && !unmarked && <Button onClick={() => setStatus('confirmada')} loading={busy === 'confirmada'}>{t('Confirmar')}</Button>}
          {(a.status === 'pendiente' || a.status === 'confirmada') && (
            <>
              <Button variant="secondary" onClick={() => setCharging('completar')}>{t('Completada')}</Button>
              <Button variant="secondary" onClick={() => setStatus('no_asistio')} loading={busy === 'no_asistio'}>{t('No vino')}</Button>
              <Button variant="danger" onClick={() => setStatus('cancelada')} loading={busy === 'cancelada'}>{t('Cancelar')}</Button>
            </>
          )}
          {(a.status === 'completada' || a.status === 'no_asistio') && (
            <Button variant="secondary" onClick={() => setStatus('confirmada')} loading={busy === 'confirmada'}>{t('Volver a confirmada')}</Button>
          )}
        </div>}

        {/* WhatsApp */}
        {canWhatsApp && (
          <div>
            <p className="label">{t('Enviar por WhatsApp')}</p>
            <div className="flex flex-wrap gap-2">
              {messages.map((k) => (
                <LinkButton key={k} href={waLink(a.customer_phone, buildMessage(k, a, business))} variant="whatsapp" size="sm" newTab>
                  <WhatsAppIcon className="h-4 w-4" /> {MESSAGE_LABELS[k]}
                </LinkButton>
              ))}
            </div>
          </div>
        )}

        {/* Mover */}
        {(a.status === 'pendiente' || a.status === 'confirmada') && (
          <div ref={moveBox}>
            {!moving ? (
              <button onClick={() => setMoving(true)} className="text-sm font-semibold text-brand">{hasTeam ? t('Cambiar día, hora o persona') : t('Cambiar día u hora')}</button>
            ) : (
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" className="input" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                  <input type="time" className="input" value={newTime} onChange={(e) => setNewTime(e.target.value)} step={300} />
                </div>
                {hasTeam && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-sm font-semibold">{t('Con quién')}</p>
                    {!people ? <div className="flex justify-center py-2 text-slate-400"><Spinner /></div> : (
                      <ul className="space-y-1.5">
                        {people.map((p) => {
                          const key = p.id || OWNER
                          const on = newStaff === key
                          const notes = [p.busy && t('tiene otra cita'), p.away && t('ausente'), !p.away && !p.works && t('fuera de su horario'), !p.does && t('no hace estos servicios')].filter(Boolean)
                          return (
                            <li key={key}>
                              <button type="button" aria-pressed={on} disabled={p.busy && !on} onClick={() => setNewStaff(key)} className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm ring-1 disabled:opacity-50 ${on ? 'bg-brand/10 ring-brand' : 'bg-white ring-slate-200'}`}>
                                <span className="min-w-0 truncate font-semibold">{nameOf(p)}{key === (a.staff_id || OWNER) && <span className="font-normal text-slate-500"> · {t('ahora')}</span>}</span>
                                <span className={`shrink-0 text-right text-xs ${notes.length ? 'text-amber-700' : 'text-emerald-700'}`}>{notes.length ? notes.join(' · ') : t('libre')}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    {newStaff !== (a.staff_id || OWNER) && (
                      <p className="mt-2 text-xs text-slate-500">
                        {t('El precio no cambia: es el que acordaste con el cliente.')}{' '}
                        {a.series_id && <>{t('Solo cambia esta cita, no las demás de su cita fija.')}{' '}</>}
                        {t('Si el cliente activó los avisos, le llega uno; si no, escríbele tú.')}
                      </p>
                    )}
                  </div>
                )}
                {error && <div className="mt-2"><Alert>{error}</Alert></div>}
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={move} loading={busy === 'move'} disabled={hasTeam && (!people || Boolean(picked?.busy))}>{t('Mover cita')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setMoving(false)}>{t('Cancelar')}</Button>
                </div>
              </div>
            )}
          </div>
        )}

        {a.deposit_paid_at ? (
          <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            <b>✓ {t('Depósito pagado con PayPal')}{a.deposit_paid_amount ? `: ${money(a.deposit_paid_amount, business.currency)}` : ''}</b>
            <span className="block text-xs">{t('El dinero ya está en tu cuenta PayPal. Si hay que devolverlo, hazlo desde tu PayPal.')}</span>
          </div>
        ) : business.deposit_enabled && a.source === 'web' && <DepositProof path={a.deposit_proof_path || null} />}

        <Field label={t('Nota interna (solo la ves tú)')}>
          <textarea className="input min-h-[70px]" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {note !== (a.internal_note || '') && <Button size="sm" variant="secondary" onClick={saveNote} loading={busy === 'note'}>{t('Guardar nota')}</Button>}
      </div>
    </Modal>
  )
}

/** Cita fija: cada cuánto se repite y el botón para pararla desde esta cita */
function SeriesBox({ a, onStopped }: { a: Appointment; onStopped: () => void }) {
  const [series, setSeries] = useState<AppointmentSeries | null>(null)
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('appointment_series').select('id, every_days, start_day, local_time, active').eq('id', a.series_id!).maybeSingle()
      .then(({ data }) => setSeries(data as AppointmentSeries | null))
  }, [a.series_id])

  if (!series) return null
  const upcoming = new Date(a.starts_at).getTime() > serverNow() && (a.status === 'pendiente' || a.status === 'confirmada')
  const stop = async () => {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('owner_stop_series', { p_id: series.id, p_from: a.starts_at })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(tn(Number(data) || 0, 'Cita fija parada: {n} cita cancelada', 'Cita fija parada: {n} citas canceladas'))
    onStopped()
  }
  return (
    <div className="space-y-2 rounded-xl bg-brand/5 p-3 text-sm ring-1 ring-brand/15">
      <div className="flex items-center justify-between gap-3">
        <span>
          <b>{series.every_days === 7 ? t('Cita fija · cada semana') : t('Cita fija · cada 15 días')}</b>
          {!series.active && <span className="block text-slate-500">{t('Parada: ya no se crean más.')}</span>}
        </span>
        {series.active && !sure && <Button size="sm" variant="secondary" onClick={() => setSure(true)}>{t('Parar')}</Button>}
      </div>
      {sure && (
        <div className="space-y-2">
          <p className="text-slate-600">{upcoming
            ? t('Se cancelan esta cita y todas las siguientes de esta cita fija. Las anteriores se quedan. Avisa tú al cliente.')
            : t('Se cancelan todas las que quedan de esta cita fija. Las pasadas se quedan. Avisa tú al cliente.')}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="danger" onClick={stop} loading={busy}>{t('Sí, parar')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setSure(false)}>{t('No')}</Button>
          </div>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  )
}

/** Lo cobrado de una cita completada: importe, forma de pago, propina y lo que debe */
function PaymentSummary({ a, onEdit }: { a: Appointment; onEdit: () => void }) {
  const { business } = usePanel()
  const cur = (n: number) => money(n, business.currency)
  if (!hasPayment(a)) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
        <span className="text-sm text-slate-600">{t('Cobro sin apuntar: se cuenta el total.')}</span>
        <Button size="sm" variant="secondary" onClick={onEdit}>{t('Apuntar cobro')}</Button>
      </div>
    )
  }
  const debt = owed(a)
  return (
    <div className={`rounded-xl p-3 ring-1 ${debt ? 'bg-amber-50 ring-amber-200' : 'bg-emerald-50 ring-emerald-200'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm">
          <p className="font-bold">
            {Number(a.paid_amount) > 0
              ? t('Cobrado: {amount} · {method}', { amount: cur(Number(a.paid_amount)), method: payMethodLabel(a.pay_method) })
              : t('Aún no ha pagado')}
          </p>
          {Number(a.tip) > 0 && <p className="text-slate-600">{t('Propina: {amount}', { amount: cur(Number(a.tip)) })}</p>}
          {debt > 0 && <p className="font-semibold text-amber-800">{t('Te debe {amount}', { amount: cur(debt) })}</p>}
        </div>
        <Button size="sm" variant="secondary" onClick={onEdit}>{debt > 0 ? t('Cobrar') : t('Cambiar')}</Button>
      </div>
    </div>
  )
}

/** Apuntar el cobro: cuánto pagó (por defecto el total), cómo y la propina. Con "complete" además
 * marca la cita como completada (y deja hacerlo sin apuntar el cobro, como antes). */
function ChargeForm({ a, complete, onCancel, onSaved }: { a: Appointment; complete: boolean; onCancel: () => void; onSaved: () => void }) {
  const { business } = usePanel()
  const cur = (n: number) => money(n, business.currency)
  const total = Number(a.total)
  // Si debía algo, se propone el total (ya lo pagó todo); si no, lo que ya estaba apuntado
  const [amount, setAmount] = useState(String(hasPayment(a) && owed(a) === 0 ? Number(a.paid_amount) : total))
  const [method, setMethod] = useState<PayMethod>(a.pay_method || 'efectivo')
  const [tip, setTip] = useState(Number(a.tip) > 0 ? String(a.tip) : '')
  const [busy, setBusy] = useState<'cobro' | 'sin' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const value = parseAmount(amount)
  const debt = value === null ? 0 : Math.max(0, total - value)

  const save = async (withPayment: boolean) => {
    const tipValue = tip.trim() ? parseAmount(tip) : 0
    if (withPayment && value === null) return setError(t('Escribe cuánto te pagó (0 si aún no ha pagado).'))
    if (withPayment && tipValue === null) return setError(t('La propina tiene que ser un número.'))
    setBusy(withPayment ? 'cobro' : 'sin')
    setError(null)
    const patch: Partial<Appointment> = withPayment
      ? { paid_amount: value, pay_method: value! > 0 ? method : null, tip: tipValue! }
      : {}
    if (complete) patch.status = 'completada'
    const { error } = await supabase.from('appointments').update(patch).eq('id', a.id)
    setBusy(null)
    if (error) setError(errorMessage(error))
    else onSaved()
  }

  const chip = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${active ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`

  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="font-bold">{complete ? t('Cita completada: ¿cuánto te pagó?') : t('Cobro de la cita')}</p>
      <div>
        <input className="input" type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={t('Importe cobrado ({currency})', { currency: business.currency })} />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={chip(value === total)} onClick={() => setAmount(String(total))}>{t('Todo · {amount}', { amount: cur(total) })}</button>
          <button type="button" className={chip(value === 0)} onClick={() => setAmount('0')}>{t('Aún no ha pagado')}</button>
        </div>
        {debt > 0 && <p className="mt-2 text-sm font-semibold text-amber-800">{t('Te quedará debiendo {amount}', { amount: cur(debt) })}</p>}
      </div>
      {value !== null && value > 0 && (
        <div>
          <span className="label">{t('¿Cómo te pagó?')}</span>
          <div className="flex flex-wrap gap-2">
            {PAY_METHODS.map((m) => <button key={m.id} type="button" className={chip(method === m.id)} onClick={() => setMethod(m.id)}>{m.label}</button>)}
          </div>
        </div>
      )}
      <Field label={t('Propina (opcional)')}>
        <input className="input" type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={tip} onChange={(e) => setTip(e.target.value)} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button block onClick={() => save(true)} loading={busy === 'cobro'}>{t('Guardar cobro')}</Button>
        <Button variant="ghost" onClick={onCancel}>{t('Cancelar')}</Button>
      </div>
      {complete && (
        <button type="button" onClick={() => save(false)} disabled={busy !== null} className="text-sm font-semibold text-slate-500 underline">
          {t('Marcar completada sin apuntar el cobro')}
        </button>
      )}
    </div>
  )
}

/** El depósito de la cita: la captura que subió el cliente (con un enlace firmado de un rato) o que aún no la subió */
function DepositProof({ path }: { path: string | null }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!path) return
    supabase.storage.from('deposit-proofs').createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl || null))
  }, [path])
  if (!path) {
    return <Alert kind="warning">{t('El cliente aún no ha subido la captura del depósito.')}</Alert>
  }
  return (
    <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
      {url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="" className="h-16 w-16 rounded-lg object-cover" /></a> : <span className="h-16 w-16 rounded-lg bg-emerald-100" />}
      <span className="min-w-0 text-sm text-emerald-900">
        <b>{t('Depósito: captura recibida')}</b>
        {url && <a href={url} target="_blank" rel="noreferrer" className="block font-semibold underline">{t('Ver la captura')}</a>}
      </span>
    </div>
  )
}
