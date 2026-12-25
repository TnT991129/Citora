// Pestaña "Ajustes": cobro, precio y prueba, contacto, negocios nuevos, avisos, encuestas y lo
// técnico. En el ordenador, cada grupo con su explicación a la izquierda y sus campos a la derecha.
// El cobro y las mensualidades son de la versión elegida arriba (Cuba: tarjeta y CUP; Internacional:
// PayPal y USD); lo demás vale para las dos.
import { useEffect, useState } from 'react'
import { Alert, Button, Field, PageLoader, Toggle, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { isPushSubscribed, pushProblemMessage, pushSupported, subscribeAdminPush, unsubscribePush } from '../../lib/push'
import { supabase } from '../../lib/supabase'
import { Icon } from '../panel/Panel'
import { AdminTelegram } from './AdminTelegram'
import { ADMIN_TZ, MARKETS, type Market } from './adminData'
import { PageTitle, SettingsGroup } from './adminUi'
import { TimezoneSelect } from './OwnerModals'

interface Settings {
  card_number: string
  card_holder: string
  card_phone: string
  admin_whatsapp: string
  community_url: string
  price_basico: number
  price_plus: number
  price_ultra: number
  trial_days: number
  /** Días de prueba de la internacional; null = los de Cuba. Falta si la base es anterior (ver schema.sql). */
  trial_days_int?: number | null
  price_int_inicio: number
  price_int_basico: number
  price_int_ultra: number
  discount_3m: number
  discount_6m: number
  paypal_client_id: string
  paypal_sandbox_client_id: string
  paypal_sandbox_code: string
  push_function_url: string | null
  push_shared_secret: string | null
  moderate_function_url: string | null
  default_timezone: string
}

/** Campo numérico con su unidad a la derecha ("1500 CUP", "15 días") */
function SuffixInput({ value, suffix, onChange, min, max, decimals }: { value: number; suffix: string; onChange: (v: number) => void; min?: number; max?: number; decimals?: boolean }) {
  return (
    <div className="flex items-center rounded-xl border border-slate-300 bg-white pr-3.5 shadow-sm shadow-slate-900/[0.03] transition focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
      <input className="w-full min-w-0 rounded-xl bg-transparent px-3.5 py-2.5 text-base outline-none" type="number" inputMode={decimals ? 'decimal' : 'numeric'} step={decimals ? 0.01 : 1} min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="shrink-0 text-slate-400">{suffix}</span>
    </div>
  )
}

export default function AdminSettings({ market }: { market: Market }) {
  const [s, setS] = useState<Settings | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('platform_settings').select('*').eq('id', 1).single().then(({ data, error }) => (error ? setError(errorMessage(error)) : setS(data as Settings)))
  }, [])

  if (error && !s) return <Alert>{error}</Alert>
  if (!s) return <PageLoader />

  const communityError = s.community_url && !/^https:\/\//.test(s.community_url) ? 'Pega el enlace completo, empezando por https://' : null
  const paypalError = [s.paypal_client_id, s.paypal_sandbox_client_id].some((v) => v && !/^[A-Za-z0-9_-]+$/.test(v)) ? 'El Client ID solo lleva letras, números, guiones y guiones bajos (cópialo tal cual de PayPal).' : null

  const save = async () => {
    if (communityError) return setError(communityError)
    if (paypalError) return setError(paypalError)
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('platform_settings').update({ ...s, updated_at: new Date().toISOString() }).eq('id', 1)
    setBusy(false)
    if (error) setError(errorMessage(error))
    else flash('Ajustes guardados')
  }

  const saveButton = (block?: boolean) => (
    <Button onClick={save} loading={busy} block={block} size={block ? 'lg' : 'md'} className="!bg-slate-900 !bg-none !shadow-none">Guardar cambios</Button>
  )

  return (
    <div>
      <PageTitle title={`Ajustes · ${MARKETS[market].flag} ${MARKETS[market].label}`} right={<div className="hidden lg:block">{saveButton()}</div>} />
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}

      <div className="mt-6 divide-y divide-slate-200">
        {market === 'cu' ? (
          <>
            <SettingsGroup id="cobro" title="Dónde te pagan" desc="Lo ven los negocios de Cuba al pagar su mensualidad. Tú apruebas cada pago en Cobros.">
              <div className="card space-y-4">
                <Field label="Número de tarjeta">
                  <input className="input font-mono tracking-wide" value={s.card_number} onChange={(e) => setS({ ...s, card_number: e.target.value })} placeholder="9200 0000 0000 0000" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Titular (opcional)">
                    <input className="input" value={s.card_holder} onChange={(e) => setS({ ...s, card_holder: e.target.value })} />
                  </Field>
                  <Field label="Teléfono para confirmar (opcional)">
                    <input className="input" value={s.card_phone} onChange={(e) => setS({ ...s, card_phone: e.target.value })} placeholder="+53 5xxxxxxx" />
                  </Field>
                </div>
                <p className="text-xs text-slate-500">Algunas apps (ej. Transfermóvil en Android) piden un teléfono además de la tarjeta para confirmar que el destino es correcto.</p>
              </div>
            </SettingsGroup>

            <SettingsGroup id="precios" title="Mensualidades en Cuba" desc="Dos planes: Solo (todo menos el equipo) y Equipo (con varios profesionales). Lo ven los negocios de Cuba al pagar y en la portada.">
              <div className="card grid gap-4 sm:grid-cols-2">
                <Field label="Citora Solo, al mes">
                  <SuffixInput value={s.price_basico} suffix="CUP" min={0} onChange={(v) => setS({ ...s, price_basico: v, price_plus: v })} />
                </Field>
                <Field label="Citora Equipo, al mes">
                  <SuffixInput value={s.price_ultra} suffix="CUP" min={0} onChange={(v) => setS({ ...s, price_ultra: v })} />
                </Field>
              </div>
            </SettingsGroup>
          </>
        ) : (
          <>
            <SettingsGroup id="cobro" title="Cobro con PayPal" desc="Los negocios de fuera de Cuba (citora-app.com) pagan con PayPal o tarjeta y se activan solos, sin que tengas que aprobar nada.">
              <div className="card">
                <Field
                  label="PayPal · Client ID"
                  hint="De developer.paypal.com → Apps & Credentials. Con él salen los botones de pago y el cobro es automático: el negocio paga y se activa solo. La clave secreta NO va aquí (va en la función paypal-checkout). Vacío: aún no se puede pagar."
                  error={paypalError}
                >
                  <input className="input font-mono" value={s.paypal_client_id || ''} onChange={(e) => setS({ ...s, paypal_client_id: e.target.value.trim() })} placeholder="AXxx…" autoComplete="off" />
                </Field>
              </div>
              <div className="card mt-3 space-y-3">
                <p className="text-sm text-slate-600">
                  <b>Modo de pruebas (sandbox).</b> Para probar el depósito al reservar con dinero falso, solo en un negocio: ese negocio usa las cuentas de prueba de PayPal y todos los demás siguen cobrando de verdad. Deja el código vacío para apagarlo.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="PayPal sandbox · Client ID" hint="De developer.paypal.com → Apps & Credentials → pestaña Sandbox. Su clave secreta va en la función (PAYPAL_SANDBOX_SECRET).">
                    <input className="input font-mono" value={s.paypal_sandbox_client_id || ''} onChange={(e) => setS({ ...s, paypal_sandbox_client_id: e.target.value.trim() })} placeholder="AXxx…" autoComplete="off" />
                  </Field>
                  <Field label="Código del negocio de prueba" hint="El código del negocio (lo ves en Negocios). Vacío: modo de pruebas apagado.">
                    <input className="input font-mono uppercase" value={s.paypal_sandbox_code || ''} onChange={(e) => setS({ ...s, paypal_sandbox_code: e.target.value.trim() })} placeholder="ABCD-1234" autoComplete="off" />
                  </Field>
                </div>
              </div>
            </SettingsGroup>

            <SettingsGroup id="precios" title="Mensualidades internacionales" desc="Tres planes: Básico (reservas, agenda, clientes y WhatsApp), Pro (todo menos el equipo, y su web sin la marca de Citora) y Equipo (con varios profesionales). Lo ven los negocios de fuera de Cuba al pagar y en la portada internacional.">
              <div className="card grid gap-4 sm:grid-cols-3">
                <Field label="Citora Básico, al mes">
                  <SuffixInput value={s.price_int_inicio ?? 7.99} suffix="USD" min={0} decimals onChange={(v) => setS({ ...s, price_int_inicio: v })} />
                </Field>
                <Field label="Citora Pro, al mes">
                  <SuffixInput value={s.price_int_basico ?? 12.99} suffix="USD" min={0} decimals onChange={(v) => setS({ ...s, price_int_basico: v })} />
                </Field>
                <Field label="Citora Equipo, al mes">
                  <SuffixInput value={s.price_int_ultra ?? 23.5} suffix="USD" min={0} decimals onChange={(v) => setS({ ...s, price_int_ultra: v })} />
                </Field>
              </div>
            </SettingsGroup>
          </>
        )}

        <SettingsGroup id="prueba" title="Prueba y descuentos" desc="Cada versión tiene sus días de prueba gratis; los descuentos valen para las dos. La prueba gratis es con Equipo y solo cambia para los negocios que se crean después.">
          <div className="card grid gap-4 sm:grid-cols-2">
            <Field label="Prueba gratis · Cuba" hint="Para los negocios nuevos de Cuba.">
              <SuffixInput value={s.trial_days} suffix="días" min={0} max={60} onChange={(v) => setS({ ...s, trial_days: v })} />
            </Field>
            <Field
              label="Prueba gratis · Internacional"
              hint={'trial_days_int' in s ? 'Para los negocios nuevos de fuera de Cuba. Vacío: los mismos que Cuba.' : 'Para separarla de Cuba, aplica antes el último schema.sql a la base de datos.'}
            >
              <div className="flex items-center rounded-xl border border-slate-300 bg-white pr-3.5 shadow-sm shadow-slate-900/[0.03] transition focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
                <input
                  className="w-full min-w-0 rounded-xl bg-transparent px-3.5 py-2.5 text-base outline-none disabled:text-slate-400"
                  type="number"
                  inputMode="numeric"
                  step={1}
                  min={0}
                  max={60}
                  disabled={!('trial_days_int' in s)}
                  placeholder={String(s.trial_days)}
                  value={s.trial_days_int ?? ''}
                  onChange={(e) => setS({ ...s, trial_days_int: e.target.value === '' ? null : Number(e.target.value) })}
                />
                <span className="shrink-0 text-slate-400">días</span>
              </div>
            </Field>
            <Field label="Pagando 3 meses o más" hint="0 = sin descuento.">
              <SuffixInput value={s.discount_3m ?? 10} suffix="%" min={0} max={50} onChange={(v) => setS({ ...s, discount_3m: v })} />
            </Field>
            <Field label="Pagando 6 meses o más">
              <SuffixInput value={s.discount_6m ?? 15} suffix="%" min={0} max={50} onChange={(v) => setS({ ...s, discount_6m: v })} />
            </Field>
          </div>
        </SettingsGroup>

        <SettingsGroup id="contacto" title="Contacto" desc="Aquí te mandan las capturas de los pagos y te escriben los dueños.">
          <div className="card space-y-4">
            <Field label="Tu WhatsApp" hint="Con código de país, solo números.">
              <input className="input" inputMode="tel" value={s.admin_whatsapp} onChange={(e) => setS({ ...s, admin_whatsapp: e.target.value.replace(/[^\d]/g, '') })} placeholder="5355555555" />
            </Field>
            <Field
              label="Enlace del grupo de WhatsApp (opcional)"
              hint="Lo ven los dueños en su panel, en Más → Ayuda. En WhatsApp: info del grupo → Invitar con enlace → Copiar. Vacío: no sale."
              error={communityError}
            >
              <input className="input" inputMode="url" value={s.community_url || ''} onChange={(e) => setS({ ...s, community_url: e.target.value.trim() })} placeholder="https://chat.whatsapp.com/..." />
            </Field>
          </div>
        </SettingsGroup>

        {market === 'cu' && (
          <SettingsGroup id="nuevos" title="Negocios nuevos" desc="La hora con la que empiezan los de Cuba al crear su app (los de fuera usan la de su móvil). La de cada negocio se cambia en su ficha.">
            <div className="card">
              <Field label="Zona horaria">
                <TimezoneSelect value={s.default_timezone || ADMIN_TZ} onChange={(tz) => setS({ ...s, default_timezone: tz })} />
              </Field>
            </div>
          </SettingsGroup>
        )}

        <SettingsGroup id="tecnico" title="Técnico" desc="Las funciones de avisos y de revisar fotos. Rara vez hace falta tocarlo.">
          <details className="group card">
            <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
              <Icon name="chevron" className="h-4 w-4 text-slate-400 transition group-open:rotate-90" />
              Avisos push y moderación de fotos
              <span className={`chip ml-auto whitespace-nowrap font-semibold ${s.push_function_url ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {s.push_function_url ? 'Configurado' : 'Sin configurar'}
              </span>
            </summary>
            <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-500">
                Se rellenan después de desplegar <code className="rounded bg-slate-100 px-1">supabase/functions/notify-push</code> y <code className="rounded bg-slate-100 px-1">moderate-photo</code>. Mientras estén vacías, la app funciona igual, sin avisos y con las fotos aprobadas solas.
              </p>
              <Field label="Dirección de la función de avisos" hint="La URL que te da 'supabase functions deploy notify-push'.">
                <input className="input" value={s.push_function_url || ''} onChange={(e) => setS({ ...s, push_function_url: e.target.value.trim() || null })} placeholder="https://xxxx.supabase.co/functions/v1/notify-push" />
              </Field>
              <Field label="Clave secreta" hint="La misma frase que pusiste en PUSH_SHARED_SECRET al desplegar. También la usa la moderación.">
                <input className="input font-mono" value={s.push_shared_secret || ''} onChange={(e) => setS({ ...s, push_shared_secret: e.target.value.trim() || null })} />
              </Field>
              <Field label="Dirección de la moderación de fotos" hint="La URL que te da 'supabase functions deploy moderate-photo'.">
                <input className="input" value={s.moderate_function_url || ''} onChange={(e) => setS({ ...s, moderate_function_url: e.target.value.trim() || null })} placeholder="https://xxxx.supabase.co/functions/v1/moderate-photo" />
              </Field>
            </div>
          </details>
          <AdminTelegram />
        </SettingsGroup>
      </div>

      <div className="pt-2 lg:hidden">{saveButton(true)}</div>
    </div>
  )
}

const NUDGE_KEY = 'citora:admin-avisos-luego'

/** En Inicio: avisa si no te va a llegar ningún aviso (pago declarado, negocio nuevo…), porque el
 *  servidor de avisos no está configurado o porque este dispositivo no los tiene activados.
 *  «Ahora no» lo esconde una semana en este dispositivo. */
export function AdminPushNudge({ onConfigure }: { onConfigure: () => void }) {
  const [state, setState] = useState<'server' | 'device' | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    supabase.from('platform_settings').select('push_function_url').eq('id', 1).single().then(async ({ data, error }) => {
      if (!alive || error) return
      if (!(data as { push_function_url: string | null }).push_function_url) return setState('server')
      if (!pushSupported()) return
      try {
        const later = Number(localStorage.getItem(NUDGE_KEY) || 0)
        if (later > Date.now()) return
      } catch {
        /* sin almacenamiento: se enseña */
      }
      const on = await isPushSubscribed()
      if (alive && !on) setState('device')
    })
    return () => {
      alive = false
    }
  }, [])

  if (!state) return null

  if (state === 'server') {
    return (
      <section className="card space-y-2 ring-1 ring-amber-300" aria-label="Avisos sin configurar">
        <p className="font-bold">No te llegará ningún aviso</p>
        <p className="text-sm text-slate-500">El servidor de avisos no está configurado: no te enterarás al momento de los pagos declarados ni de los negocios nuevos.</p>
        <button type="button" onClick={onConfigure} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white">Configurar en Ajustes</button>
      </section>
    )
  }

  const activate = async () => {
    setBusy(true)
    const res = await subscribeAdminPush()
    setBusy(false)
    if (res !== true) return flash(pushProblemMessage(res))
    setState(null)
    flash('Avisos activados en este dispositivo')
  }
  const later = () => {
    try {
      localStorage.setItem(NUDGE_KEY, String(Date.now() + 7 * 86400000))
    } catch {
      /* sin almacenamiento */
    }
    setState(null)
  }

  return (
    <section className="card space-y-2 ring-1 ring-amber-300" aria-label="Avisos desactivados">
      <p className="font-bold">Avisos desactivados en este dispositivo</p>
      <p className="text-sm text-slate-500">Actívalos para enterarte al momento cuando un negocio declare un pago o se registre.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={activate} disabled={busy} className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60">{busy ? 'Activando…' : 'Activar avisos'}</button>
        <button type="button" onClick={later} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Ahora no</button>
      </div>
    </section>
  )
}

export function AdminPushSection() {
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (pushSupported()) isPushSubscribed().then(setOn)
  }, [])

  if (!pushSupported()) {
    return <div className="card text-sm text-slate-500">Este navegador no permite avisos. Prueba desde el móvil con la app instalada.</div>
  }

  const toggle = async (v: boolean) => {
    setBusy(true)
    const res = v ? await subscribeAdminPush() : await unsubscribePush().then(() => true as const)
    setBusy(false)
    if (res !== true) return flash(pushProblemMessage(res))
    setOn(v)
    flash(v ? 'Avisos activados en este dispositivo' : 'Avisos desactivados en este dispositivo')
  }

  return (
    <div className="card flex items-center gap-3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}><Icon name="bell" className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Avisos de negocios nuevos</span>
        <span className="block text-sm text-slate-500">{busy ? 'Guardando…' : on ? 'Activados en este dispositivo' : 'Desactivados en este dispositivo'}</span>
      </span>
      {on !== null && <Toggle checked={on} onChange={toggle} label="Avisos de negocios nuevos" />}
    </div>
  )
}
