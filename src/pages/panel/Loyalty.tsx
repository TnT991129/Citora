import { useCallback, useEffect, useState } from 'react'
import { CapacityStepper } from '../../components/CapacityStepper'
import { StampCard } from '../../components/StampCard'
import { Alert, Button, Field, LinkButton, Modal, PageLoader, Toggle, WhatsAppIcon, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { dateKey, shortDate } from '../../lib/format'
import { LOYALTY_DEFAULT, loyaltyCard } from '../../lib/loyalty'
import { hasModule } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import type { LoyaltyCustomer } from '../../lib/types'
import { publicUrl } from '../../lib/url'
import { waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { Locked, useModule } from './Locked'
import { LoyaltyBox } from './LoyaltyBox'
import { t, tn } from '../../lib/i18n'

/** Tarjetas de fidelidad: cómo funciona la tarjeta y cómo la lleva cada cliente */
export default function Loyalty() {
  const allowed = useModule('clientes')
  const { business, reloadBusiness, status } = usePanel()
  const [on, setOn] = useState(business.loyalty_enabled)
  const [every, setEvery] = useState(business.loyalty_every || LOYALTY_DEFAULT)
  const [reward, setReward] = useState(business.loyalty_reward || '')
  const [selected, setSelected] = useState(Boolean(business.loyalty_selected))
  const [picking, setPicking] = useState(false)
  const [auto, setAuto] = useState(Boolean(business.loyalty_percent))
  const [percent, setPercent] = useState(String(business.loyalty_percent || 100))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<{ cards: LoyaltyCustomer[]; redeemed: number } | null>(null)
  const [open, setOpen] = useState<LoyaltyCustomer | null>(null)
  const [q, setQ] = useState('')
  const live = business.loyalty_enabled && business.loyalty_every ? business.loyalty_every : null

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('owner_loyalty')
    if (error) setError(errorMessage(error))
    else setData(data as { cards: LoyaltyCustomer[]; redeemed: number })
  }, [])

  useEffect(() => {
    if (allowed && live) void load()
  }, [allowed, live, load])

  if (!allowed) return <Locked module="clientes" />

  const save = async () => {
    const pct = Math.round(Number(percent))
    if (on && !reward.trim()) return setError(t('Escribe qué premio das.'))
    if (on && auto && !(pct >= 1 && pct <= 100)) return setError(t('El descuento va de 1 a 100.'))
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('businesses').update({
      loyalty_enabled: on,
      loyalty_every: every,
      loyalty_reward: reward.trim() || null,
      loyalty_percent: auto ? pct : null,
      // Si la base aún no está actualizada, la columna no existe
      ...(business.loyalty_selected === undefined ? {} : { loyalty_selected: selected }),
    }).eq('id', business.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(on ? t('Tarjeta guardada') : t('Tarjeta apagada'))
    await reloadBusiness()
    if (on) void load()
  }

  const cards = (data?.cards || []).filter((c) => matches(c, q))
  const ready = live ? (data?.cards || []).filter((c) => c.stamps >= live).length : 0
  const canWhatsApp = hasModule(status.effective_plan, 'whatsapp')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">{t('Tarjetas de fidelidad')}</h1>
        <p className="text-slate-600">{t('Cada visita es un sello. Al llenar la tarjeta, tu cliente gana un premio y empieza otra.')}</p>
      </div>

      <section className="card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">{t('Tu tarjeta')}</h2>
            <p className="text-sm text-slate-500">{t('Los sellos se ponen solos con cada cita atendida.')}</p>
          </div>
          <Toggle checked={on} onChange={setOn} label={t('Tarjetas de fidelidad')} />
        </div>
        {on && (
          <>
            <div>
              <span className="label">{t('Visitas para ganar el premio')}</span>
              <CapacityStepper size="sm" min={2} max={50} value={every} onChange={setEvery} unit={(n) => (n === 1 ? t('visita') : t('visitas'))} />
              {live && every !== live && <p className="mt-1 text-xs text-slate-500">{t('Tus clientes conservan sus sellos; cambia cuántos hacen falta para el premio, también para los que ya lo tenían listo.')}</p>}
            </div>
            <Field label={t('Premio')}>
              <input className="input" maxLength={160} value={reward} onChange={(e) => setReward(e.target.value)} placeholder={t('Ej. Un servicio gratis')} />
            </Field>
            {business.loyalty_selected !== undefined && (
              <div role="group" aria-labelledby="fid-quien">
                <span id="fid-quien" className="label">{t('¿Para quién?')}</span>
                <div className="flex flex-wrap gap-2">
                  {([[false, t('Todos mis clientes')], [true, t('Solo los que yo elija')]] as const).map(([v, label]) => (
                    <button key={String(v)} type="button" aria-pressed={selected === v} onClick={() => setSelected(v)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${selected === v ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`}>{label}</button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">{selected
                  ? t('Nadie la tiene hasta que se la des. Solo la ven ellos y no se anuncia en tu página.')
                  : business.loyalty_selected
                    ? t('Todos la tendrán, y a cada uno le contarán también las visitas que hizo sin tarjeta.')
                    : t('Cada cliente la tiene desde su primera visita.')}</p>
              </div>
            )}
            <div role="group" aria-labelledby="fid-como">
              <span id="fid-como" className="label">{t('¿Cómo se da?')}</span>
              <div className="flex flex-wrap gap-2">
                {([[false, t('Lo entrego yo')], [true, t('Descuento en la cita')]] as const).map(([v, label]) => (
                  <button key={String(v)} type="button" aria-pressed={auto === v} onClick={() => setAuto(v)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${auto === v ? 'bg-brand text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300'}`}>{label}</button>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">{auto
                ? t('Cuando uses el premio en una cita, su total baja solo. 100% = gratis.')
                : t('Para un regalo o un producto: el precio de la cita no cambia.')}</p>
            </div>
            {auto && (
              <Field label={t('Descuento (%)')}>
                <input className="input" inputMode="numeric" maxLength={3} value={percent} onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))} />
              </Field>
            )}
            <div>
              <span className="label">{t('Así la ven tus clientes')}</span>
              <StampCard balance={Math.min(3, every - 1)} every={every} reward={reward.trim() || null} />
              <p className="mt-1 text-xs text-slate-500">{selected ? t('Sale en la página de su cita.') : t('Sale en la página de su cita, y el premio se anuncia en la tuya.')}</p>
            </div>
          </>
        )}
        {!live && on && <p className="text-sm text-slate-500">{t('Cuenta las visitas desde hoy. Si alguien ya llevaba sellos, pónselos en su ficha.')}</p>}
        {!on && business.loyalty_enabled && <p className="text-sm text-slate-500">{t('Si la apagas, tus clientes dejan de verla. Los sellos no se pierden: vuelven al encenderla, con las visitas de mientras.')}</p>}
        {error && <Alert>{error}</Alert>}
        <Button block onClick={save} loading={busy}>{t('Guardar')}</Button>
      </section>

      {live && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{t('Tus clientes')}</h2>
            {data && <p className="text-sm text-slate-500">{tn(ready, '{n} con premio listo', '{n} con premio listo')} · {tn(data.redeemed, '{n} premio entregado', '{n} premios entregados')}</p>}
          </div>
          {business.loyalty_selected && <Button block variant="secondary" onClick={() => setPicking(true)}>{t('+ Dar la tarjeta a un cliente')}</Button>}
          {!data ? !error && <PageLoader /> : data.cards.length === 0 ? (
            <div className="card text-center text-slate-600">{business.loyalty_selected ? t('Todavía no le has dado la tarjeta a nadie.') : t('Aún no hay sellos. Aparecerán solos cuando atiendas la próxima cita.')}</div>
          ) : (
            <>
              {data.cards.length > 8 && <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Buscar por nombre o teléfono')} aria-label={t('Buscar por nombre o teléfono')} />}
              <ul className="space-y-2">
                {cards.slice(0, 100).map((c) => {
                  const k = loyaltyCard(c.stamps, live)
                  return (
                    <li key={c.phone} className="card flex items-center justify-between gap-3">
                      <button type="button" onClick={() => setOpen(c)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate font-bold">{c.name}</span>
                        <span className={`block text-sm ${k.rewards > 0 ? 'font-semibold text-emerald-800' : 'text-slate-500'}`}>
                          {k.rewards > 0 ? tn(k.rewards, '{n} premio listo', '{n} premios listos') : t('{n} de {total} sellos', { n: k.stamps, total: k.every })}
                          {c.last_visit && <span className="font-normal text-slate-500"> · {t('última visita {d}', { d: shortDate(dateKey(c.last_visit, business.timezone)) })}</span>}
                        </span>
                      </button>
                      {k.rewards > 0 && canWhatsApp && c.phone.length >= 8 && (
                        <LinkButton
                          size="sm"
                          variant="whatsapp"
                          newTab
                          href={waLink(c.phone, t('Hola {first}, ¡completaste tu tarjeta en {business}! 🎁 Tu premio: {reward}. Reserva cuando quieras: {url}', {
                            first: c.name.split(' ')[0], business: business.name, reward: business.loyalty_reward || t('tu premio'), url: publicUrl(business.slug),
                          }))}
                        >
                          <WhatsAppIcon className="h-4 w-4" /> {t('Avisar')}
                        </LinkButton>
                      )}
                    </li>
                  )
                })}
              </ul>
              {cards.length === 0 && <p className="text-center text-slate-500">{business.loyalty_selected ? t('Nadie con ese nombre o teléfono tiene tarjeta.') : t('Nadie con ese nombre o teléfono tiene sellos.')}</p>}
              {cards.length > 100 && <p className="text-center text-sm text-slate-500">{t('Se ven los 100 primeros. Busca por nombre para ver a los demás.')}</p>}
            </>
          )}
        </section>
      )}

      {picking && <PickCustomer have={(data?.cards || []).map((c) => c.phone)} onClose={() => setPicking(false)} onGiven={load} />}
      {open && (
        <Modal open onClose={() => setOpen(null)} title={open.name}>
          <LoyaltyBox phone={open.phone} onChanged={load} />
        </Modal>
      )}
    </div>
  )
}

/** Elegir a quién se le da la tarjeta, entre los clientes que ya tienen alguna cita */
function PickCustomer({ have, onClose, onGiven }: { have: string[]; onClose: () => void; onGiven: () => Promise<void> }) {
  const [list, setList] = useState<{ phone: string; name: string }[] | null>(null)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void supabase.rpc('owner_customers').then(({ data, error }) => {
      if (error) setError(errorMessage(error))
      else setList(data as { phone: string; name: string }[])
    })
  }, [])

  const give = async (phone: string) => {
    setBusy(phone)
    setError(null)
    const { error } = await supabase.rpc('owner_loyalty_member', { p_phone: phone, p_on: true })
    if (error) setError(errorMessage(error))
    else {
      flash(t('Tarjeta dada'))
      await onGiven()
    }
    setBusy(null)
  }

  const found = (list || []).filter((c) => !have.includes(c.phone) && matches(c, q))
  return (
    <Modal open onClose={onClose} title={t('Dar la tarjeta')}>
      <div className="space-y-3">
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Buscar por nombre o teléfono')} aria-label={t('Buscar por nombre o teléfono')} />
        {error && <Alert>{error}</Alert>}
        {!list ? !error && <PageLoader /> : found.length === 0 ? (
          <p className="text-center text-slate-500">{q.trim() ? t('No hay clientes sin tarjeta con ese nombre o teléfono.') : t('No te quedan clientes sin tarjeta. Aquí salen los que ya tienen alguna cita.')}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {found.slice(0, 50).map((c) => (
              <li key={c.phone} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="block text-sm text-slate-500">{c.phone}</span>
                </span>
                <Button size="sm" variant="secondary" loading={busy === c.phone} disabled={busy !== null} onClick={() => give(c.phone)}>{t('Dar tarjeta')}</Button>
              </li>
            ))}
          </ul>
        )}
        {found.length > 50 && <p className="text-center text-sm text-slate-500">{t('Se ven los 50 primeros. Busca por nombre para ver a los demás.')}</p>}
        <p className="text-xs text-slate-500">{t('Sus visitas cuentan desde ahora. Si quieres reconocerle las anteriores, ponle sellos en su ficha.')}</p>
      </div>
    </Modal>
  )
}

function matches(c: { name: string; phone: string }, q: string): boolean {
  const needle = q.trim().toLowerCase()
  const digits = needle.replace(/\D/g, '')
  return !needle || c.name.toLowerCase().includes(needle) || (digits !== '' && c.phone.includes(digits))
}
