import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CapacityStepper } from '../../components/CapacityStepper'
import { Alert, Button, Field, Toggle, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { usePanel } from './context'
import { t } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'
import { hasModule } from '../../lib/plans'
import { PAYPAL_CURRENCIES } from '../../lib/format'

const POLICIES_MAX = 5000

export default function Policies() {
  const { business, reloadBusiness, status, link } = usePanel()
  // Depósito con tarjeta o PayPal (Pro y Equipo, internacional): el dinero va a la cuenta PayPal del negocio
  const canPayPal = IS_INT && hasModule(status.effective_plan, 'deposito')
  const paypalCurrency = PAYPAL_CURRENCIES.includes(business.currency)
  const [form, setForm] = useState({
    min_notice_hours: business.min_notice_hours,
    max_days_ahead: business.max_days_ahead,
    max_pending_bookings: business.max_pending_bookings, // null = sin límite
    max_daily_bookings: business.max_daily_bookings, // null = sin límite
    cancel_notice_hours: business.cancel_notice_hours,
    reschedule_notice_hours: business.reschedule_notice_hours,
    max_reschedules: business.max_reschedules, // null = sin límite
    deposit_enabled: business.deposit_enabled,
    deposit_amount: business.deposit_amount != null ? String(business.deposit_amount) : '',
    deposit_instructions: business.deposit_instructions || '',
    deposit_hours: business.deposit_hours ?? null,
    deposit_paypal: business.deposit_paypal || '',
    loyalty_enabled: business.loyalty_enabled,
    loyalty_every: business.loyalty_every || 5,
    loyalty_reward: business.loyalty_reward || '',
    policies: business.policies || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const save = async () => {
    // Internacional: el depósito se cobra con PayPal, así que hacen falta el importe y el correo de PayPal
    if (IS_INT && form.deposit_enabled && canPayPal) {
      if (!(Number(form.deposit_amount) > 0)) return setError(t('Escribe el importe del depósito.'))
      if (!form.deposit_paypal.trim()) return setError(t('Escribe el correo de tu cuenta PayPal para cobrar el depósito.'))
    }
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('businesses').update({
      min_notice_hours: form.min_notice_hours,
      max_days_ahead: form.max_days_ahead,
      max_pending_bookings: form.max_pending_bookings,
      max_daily_bookings: form.max_daily_bookings,
      cancel_notice_hours: form.cancel_notice_hours,
      reschedule_notice_hours: form.reschedule_notice_hours,
      max_reschedules: form.max_reschedules,
      deposit_enabled: form.deposit_enabled && (!IS_INT || (canPayPal && paypalCurrency)),
      deposit_amount: form.deposit_enabled && Number(form.deposit_amount) > 0 ? Number(form.deposit_amount) : null,
      deposit_instructions: form.deposit_enabled ? (form.deposit_instructions.trim() || null) : null,
      deposit_hours: form.deposit_enabled ? form.deposit_hours : null,
      ...(canPayPal ? { deposit_paypal: form.deposit_paypal.trim() || null } : {}),
      loyalty_enabled: form.loyalty_enabled,
      loyalty_every: form.loyalty_enabled ? form.loyalty_every : null,
      loyalty_reward: form.loyalty_enabled ? (form.loyalty_reward.trim() || null) : null,
      policies: form.policies.trim() || null,
    }).eq('id', business.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(t('Políticas guardadas'))
    reloadBusiness()
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-2xl font-extrabold">{t('Políticas')}</h1>
        <p className="text-sm text-slate-500">{t('Reglas de reserva y lo que leen tus clientas antes de reservar.')}</p>
      </div>

      <section className="card space-y-4">
        <h2 className="font-bold">{t('Reglas')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Reservar con al menos')} hint={t('Antelación mínima para reservar por la web.')}>
            <select className="input" value={form.min_notice_hours} onChange={(e) => set({ min_notice_hours: Number(e.target.value) })}>
              {[0, 1, 2, 3, 4, 6, 12, 24, 48].map((h) => <option key={h} value={h}>{h === 0 ? t('Sin mínimo') : `${h} h`}</option>)}
            </select>
          </Field>
          <Field label={t('Reservar hasta')} hint={t('Cuántos días hacia adelante se ve el calendario.')}>
            <select className="input" value={form.max_days_ahead} onChange={(e) => set({ max_days_ahead: Number(e.target.value) })}>
              {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} {t('días')}</option>)}
            </select>
          </Field>
          <Field label={t('Cancelar hasta')} hint={t('Horas antes de la cita.')}>
            <select className="input" value={form.cancel_notice_hours} onChange={(e) => set({ cancel_notice_hours: Number(e.target.value) })}>
              {[0, 1, 2, 3, 6, 12, 24, 48].map((h) => <option key={h} value={h}>{h === 0 ? t('Hasta la hora') : t('{h} h antes', { h: h })}</option>)}
            </select>
          </Field>
          <Field label={t('Cambiar hasta')} hint={t('Día u hora de la cita, horas antes.')}>
            <select className="input" value={form.reschedule_notice_hours} onChange={(e) => set({ reschedule_notice_hours: Number(e.target.value) })}>
              {[0, 1, 2, 3, 6, 12, 24, 48].map((h) => <option key={h} value={h}>{h === 0 ? t('Hasta la hora') : t('{h} h antes', { h: h })}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <span className="label">{t('Citas pendientes por clienta')}</span>
            <p className="mb-2 text-sm text-slate-500">
              {t('Cuántas citas futuras puede tener a la vez con el mismo teléfono. Útil para evitar abusos; si tus clientas suelen reservar varias citas seguidas (ej. de varias semanas), pon "Sin límite".')}
            </p>
            <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.max_pending_bookings === null}
                onChange={(e) => set({ max_pending_bookings: e.target.checked ? null : 2 })}
              />
              {t('Sin límite')}
            </label>
            {form.max_pending_bookings !== null && (
              <CapacityStepper
                size="sm"
                min={1}
                max={50}
                value={form.max_pending_bookings}
                onChange={(n) => set({ max_pending_bookings: n })}
                unit={(n) => (n === 1 ? t('cita pendiente') : t('citas pendientes'))}
              />
            )}
          </div>
          <div>
            <span className="label">{t('Citas creadas por día')}</span>
            <p className="mb-2 text-sm text-slate-500">
              {t('Cuántas veces puede reservar un mismo teléfono en 24 horas. Otra forma de evitar abusos, aparte de la de arriba.')}
            </p>
            <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.max_daily_bookings === null}
                onChange={(e) => set({ max_daily_bookings: e.target.checked ? null : 3 })}
              />
              {t('Sin límite')}
            </label>
            {form.max_daily_bookings !== null && (
              <CapacityStepper
                size="sm"
                min={1}
                max={50}
                value={form.max_daily_bookings}
                onChange={(n) => set({ max_daily_bookings: n })}
                unit={(n) => (n === 1 ? t('cita al día') : t('citas al día'))}
              />
            )}
          </div>
          <div>
            <span className="label">{t('Cambios por cita')}</span>
            <p className="mb-2 text-sm text-slate-500">{t('Veces que puede cambiar la fecha u hora de una misma cita.')}</p>
            <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.max_reschedules === null}
                onChange={(e) => set({ max_reschedules: e.target.checked ? null : 1 })}
              />
              {t('Sin límite')}
            </label>
            {form.max_reschedules !== null && (
              <CapacityStepper
                size="sm"
                min={1}
                max={10}
                value={form.max_reschedules}
                onChange={(n) => set({ max_reschedules: n })}
                unit={(n) => (n === 1 ? t('cambio por cita') : t('cambios por cita'))}
              />
            )}
          </div>
        </div>
      </section>

      <section className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-bold">{t('Depósito para reservar')}</h2>
            <p className="text-sm text-slate-500">
              {IS_INT
                ? t('Tus clientes pagan el depósito con tarjeta o PayPal al reservar: sin pagar, no pueden reservar. El dinero llega directo a tu PayPal y la cita se confirma sola.')
                : t('El cliente lo paga por su cuenta y sube la captura desde el enlace de su cita. Tú la ves en la cita y la confirmas como siempre.')}
            </p>
          </div>
          {(!IS_INT || (canPayPal && paypalCurrency)) && (
            <Toggle checked={form.deposit_enabled} onChange={(v) => set({ deposit_enabled: v })} label={t('Pedir depósito')} />
          )}
        </div>
        {IS_INT && !canPayPal && (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            {t('Cobrar el depósito con tarjeta o PayPal está incluido en los planes Pro y Equipo.')}{' '}
            <Link to={link('plan')} className="font-semibold text-brand underline">{t('Ver planes')}</Link>
          </p>
        )}
        {IS_INT && canPayPal && !paypalCurrency && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {t('PayPal no acepta pagos en {currency}: para cobrar el depósito con tarjeta, cambia tu moneda en Ajustes.', { currency: business.currency })}
          </p>
        )}
        {form.deposit_enabled && (!IS_INT || (canPayPal && paypalCurrency)) && (
          <>
            <Field label={t('Importe')} hint={t('En {currency}.', { currency: business.currency })}>
              <input className="input" type="number" min={0} step="any" inputMode="decimal" value={form.deposit_amount} onChange={(e) => set({ deposit_amount: e.target.value })} placeholder={t('Ej. 500')} />
            </Field>
            {IS_INT && (
              <Field
                label={t('Tu correo de PayPal')}
                hint={t('El de la cuenta PayPal donde quieres recibir los depósitos (mejor una cuenta Business, que es gratis). PayPal te cobra su comisión. Si un cliente cancela y hay que devolverle el dinero, lo haces desde tu PayPal.')}
              >
                <input className="input" type="email" inputMode="email" autoComplete="email" maxLength={120} value={form.deposit_paypal} onChange={(e) => set({ deposit_paypal: e.target.value })} placeholder="tu-correo@paypal.com" />
              </Field>
            )}
            {!IS_INT && (<>
            <Field label={t('Instrucciones para el cliente')}>
              <textarea
                className="input min-h-[90px]"
                maxLength={500}
                value={form.deposit_instructions}
                onChange={(e) => set({ deposit_instructions: e.target.value })}
                placeholder={t('Ej. Transfiere a la tarjeta 9200 0000 0000 0000 y manda la captura por WhatsApp para confirmar tu cita.')}
              />
            </Field>
            <Field label={t('Si no sube la captura')} hint={t('Solo para las citas pedidas por la web que aún están por confirmar. Al cancelarse, el hueco vuelve a quedar libre.')}>
              <select className="input" value={form.deposit_hours ?? ''} onChange={(e) => set({ deposit_hours: e.target.value ? Number(e.target.value) : null })}>
                <option value="">{t('No cancelar la cita')}</option>
                {[2, 6, 12, 24, 48].map((h) => <option key={h} value={h}>{t('Cancelarla a las {h} horas', { h })}</option>)}
              </select>
            </Field>
            </>)}
          </>
        )}
      </section>

      <section className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-bold">{t('Tarjeta de cliente fiel')}</h2>
            <p className="text-sm text-slate-500">
              {t('Un aviso para tus clientas cada cierto número de visitas. Tú entregas el premio cuando te lo mencionen (no se aplica solo).')}
            </p>
          </div>
          <Toggle checked={form.loyalty_enabled} onChange={(v) => set({ loyalty_enabled: v })} label={t('Tarjeta de cliente fiel')} />
        </div>
        {form.loyalty_enabled && (
          <>
            <div>
              <span className="label">{t('Cada')}</span>
              <CapacityStepper size="sm" min={2} max={50} value={form.loyalty_every} onChange={(n) => set({ loyalty_every: n })} unit={(n) => (n === 1 ? 'visita' : 'visitas')} />
            </div>
            <Field label={t('Premio')}>
              <input className="input" maxLength={160} value={form.loyalty_reward} onChange={(e) => set({ loyalty_reward: e.target.value })} placeholder={t('Ej. Un servicio gratis')} />
            </Field>
          </>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">{t('Políticas')}</h2>
        <p className="text-sm text-slate-500">{t('Lo que tus clientes aceptan al reservar: puntualidad, cancelaciones, etc.')}</p>
        <textarea
          className="input min-h-[320px] resize-y leading-relaxed"
          rows={14}
          value={form.policies}
          maxLength={POLICIES_MAX}
          placeholder={t('Ej.\n• Llega 5 minutos antes de tu cita.\n• Si llegas más de 15 minutos tarde, puede que tengamos que cambiar tu cita.\n• Cancela con al menos 6 horas de antelación.')}
          onChange={(e) => set({ policies: e.target.value })}
        />
        <p className={`text-right text-xs ${form.policies.length > POLICIES_MAX * 0.9 ? 'text-amber-700' : 'text-slate-400'}`}>
          {form.policies.length.toLocaleString('es-ES')} / {POLICIES_MAX.toLocaleString('es-ES')} {t('caracteres')}
        </p>
      </section>

      {error && <Alert>{error}</Alert>}
      <Button block size="lg" onClick={save} loading={busy}>{t('Guardar políticas')}</Button>
    </div>
  )
}
