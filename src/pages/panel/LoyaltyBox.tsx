import { useCallback, useEffect, useState } from 'react'
import { StampCard } from '../../components/StampCard'
import { Alert, Button, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { dateKey, shortDate } from '../../lib/format'
import { loyaltyCard } from '../../lib/loyalty'
import { supabase } from '../../lib/supabase'
import type { Appointment, LoyaltyEntry } from '../../lib/types'
import { usePanel } from './context'
import { t } from '../../lib/i18n'

/** active falta si la base es anterior a la 1.8.1: entonces todos tienen tarjeta */
interface CardData { stamps: number; active?: boolean; entries: LoyaltyEntry[] }

/** La tarjeta de fidelidad de un cliente. Con una cita, el premio se usa en ella; sin cita (su ficha),
 *  además se ponen y quitan sellos y se ven los movimientos. */
export function LoyaltyBox({ phone, appointment, onChanged }: { phone: string; appointment?: Appointment; onChanged?: () => void }) {
  const { business } = usePanel()
  const every = business.loyalty_enabled ? business.loyalty_every : null
  const [data, setData] = useState<CardData | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!every || !phone) return
    // Si falla (base sin actualizar), la tarjeta no sale y lo demás sigue igual
    const { data, error } = await supabase.rpc('owner_loyalty_card', { p_phone: phone })
    if (!error && data) setData(data as CardData)
  }, [every, phone])

  useEffect(() => { void load() }, [load])

  if (!every || !data) return null
  const card = loyaltyCard(data.stamps, every)
  const used = appointment && data.entries.find((e) => e.kind === 'canje' && e.appointment_id === appointment.id && !e.returned)
  const dead = appointment && (appointment.status === 'cancelada' || appointment.status === 'no_asistio')

  const run = async (key: string, fn: string, args: Record<string, unknown>, msg: string) => {
    setBusy(key)
    setError(null)
    const { error } = await supabase.rpc(fn, args)
    setBusy(null)
    if (error) return setError(errorMessage(error))
    flash(msg)
    await load()
    onChanged?.()
  }
  const redeem = () => run('premio', 'owner_loyalty_redeem', { p_phone: phone, p_appointment: appointment?.id ?? null }, t('Premio entregado'))
  const adjust = (n: number) => run(n > 0 ? 'mas' : 'menos', 'owner_loyalty_adjust', { p_phone: phone, p_stamps: n }, n > 0 ? t('Sello puesto') : t('Sello quitado'))
  const member = (on: boolean) => run('tarjeta', 'owner_loyalty_member', { p_phone: phone, p_on: on }, on ? t('Tarjeta dada') : t('Tarjeta quitada'))
  const undo = (e: LoyaltyEntry) => run(e.id, 'owner_loyalty_undo', { p_id: e.id }, t('Deshecho'))

  if (data.active === false && !used) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm ring-1 ring-slate-200">
          <span className="text-slate-600">{t('Sin tarjeta de fidelidad')}</span>
          <Button size="sm" variant="secondary" loading={busy === 'tarjeta'} onClick={() => member(true)}>{t('Darle la tarjeta')}</Button>
        </div>
        {error && <Alert>{error}</Alert>}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <StampCard balance={data.stamps} every={every} reward={business.loyalty_reward} />
      {used ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200">
          <b>{t('Premio usado en esta cita')}</b>
          <Button size="sm" variant="secondary" loading={busy === used.id} onClick={() => undo(used)}>{t('Deshacer')}</Button>
        </div>
      ) : card.rewards > 0 && !dead && (
        <>
          <Button block onClick={redeem} loading={busy === 'premio'}>{appointment ? t('Usar el premio en esta cita') : t('Dar el premio')}</Button>
          {!appointment && business.loyalty_percent ? <p className="text-xs text-slate-500">{t('Para que se descuente solo del precio, úsalo desde la ficha de su cita.')}</p> : null}
        </>
      )}
      {!appointment && (
        <>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => adjust(1)} loading={busy === 'mas'}>{t('+ 1 sello')}</Button>
            <Button size="sm" variant="ghost" onClick={() => adjust(-1)} loading={busy === 'menos'} disabled={data.stamps < 1}>{t('Quitar 1')}</Button>
          </div>
          {data.entries.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-xl text-sm ring-1 ring-slate-200">
              {data.entries.slice(0, 6).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="font-medium">{entryText(e)}</span>
                    <span className="block text-xs text-slate-500">{shortDate(dateKey(e.created_at, business.timezone))}</span>
                  </span>
                  {e.kind !== 'inicio' && !e.returned && (
                    <button type="button" disabled={busy !== null} onClick={() => undo(e)} className="shrink-0 px-2 py-1 text-sm font-semibold text-brand">{t('Deshacer')}</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {!appointment && business.loyalty_selected && (
        <div>
          <Button size="sm" variant="ghost" loading={busy === 'tarjeta'} onClick={() => member(false)}>{t('Quitarle la tarjeta')}</Button>
          <p className="text-xs text-slate-500">{t('Deja de verla. Si se la das otra vez, vuelve con sus sellos.')}</p>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  )
}

function entryText(e: LoyaltyEntry): string {
  if (e.kind === 'canje') return e.returned ? t('Premio devuelto: la cita no se hizo') : e.reward ? t('Premio entregado: {reward}', { reward: e.reward }) : t('Premio entregado')
  if (e.kind === 'inicio') return t('Sellos que ya llevaba: {n}', { n: e.stamps })
  return e.stamps > 0 ? t('Sellos puestos por ti: {n}', { n: e.stamps }) : t('Sellos quitados por ti: {n}', { n: -e.stamps })
}
