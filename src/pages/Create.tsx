import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TimeChips } from '../components/TimeChips'
import { CapacityStepper } from '../components/CapacityStepper'
import { Alert, Button, Field, Spinner } from '../components/ui'
import { TypeIcon } from '../components/TypeIcon'
import { useSession } from '../lib/auth'
import { inkRgb, setBrandColor } from '../lib/brand'
import { ColorPicker } from '../components/ColorPicker'
import { track } from '../lib/analytics'
import { changeCurrency, createBusinessFromDraft, draftSlots, draftToCuba, loadDraft, newDraft, saveDraft, type Draft } from '../lib/draft'
import { DEFAULT_TOOLS, saveOnboarding, type SkipKey } from '../lib/onboarding'
import { errorMessage } from '../lib/errors'
import { cleanPhone, currencyFields, currencyOptions, duration, money, price, slugify, WEEKDAYS_SHORT } from '../lib/format'
import { supabase } from '../lib/supabase'
import { BUSINESS_TYPES, businessType } from '../lib/templates'
import { DEFAULT_PRICE, DEFAULT_TEAM_PRICE, trialDaysOf } from '../lib/plans'
import type { Prices } from '../lib/types'
import { rememberCuba } from '../lib/country'
import { IS_INT, isCubanPhone, marketBase, marketForPhone } from '../lib/market'
import { panelPath, publicUrl, siteUrl } from '../lib/url'
import { t as tx } from '../lib/i18n'
import { LangSwitch } from '../components/LangSwitch'
import './landing/landing.css'
import { NightBackdrop } from '../components/NightBackdrop'
import { prefersReducedMotion } from './landing/motion'

const STEPS = [tx('Tipo'), tx('Negocio'), tx('Moneda'), tx('Servicios'), tx('Horario'), tx('Cuenta')]
/** Cuánto le falta, según el paso */
const TIME_LEFT = [tx('Unos 3 minutos'), tx('Unos 3 minutos'), tx('Unos 2 minutos'), tx('Menos de 2 minutos'), tx('Un minuto'), tx('Último paso')]
/** Los pasos que se pueden saltar (se cambian después en el panel) y el texto del botón */
const SKIP: Partial<Record<number, { key: SkipKey; label: string }>> = {
  2: { key: 'moneda', label: IS_INT ? tx('Saltar, uso USD') : tx('Saltar, uso CUP') },
  3: { key: 'servicios', label: tx('Saltar, los reviso después') },
  4: { key: 'horario', label: tx('Saltar, de lunes a sábado de 9:00 a 18:00') },
}
const SKIP_NAMES: Record<SkipKey, string> = {
  moneda: IS_INT ? tx('la moneda (USD)') : tx('la moneda (CUP)'),
  servicios: tx('los servicios (de ejemplo)'),
  horario: tx('el horario (de lunes a sábado, de 9:00 a 18:00)'),
}

export default function Create() {
  const session = useSession()
  const navigate = useNavigate()
  // En la versión internacional se empieza en USD (y un borrador hecho en la de Cuba se pasa a USD)
  const [draft, setDraft] = useState<Draft>(() => {
    const loaded = loadDraft() || newDraft('otro', IS_INT ? 'USD' : 'CUP')
    // ?ref=CÓDIGO: viene invitado por otro negocio (ver referralUrl)
    const ref = new URLSearchParams(window.location.search).get('ref')
    const d = ref && /^[A-Za-z]{3}-\d{4}$/.test(ref) ? { ...loaded, ref: ref.toUpperCase() } : loaded
    const cur = d.currency || 'CUP'
    if (IS_INT && (cur === 'CUP' || cur === 'AMBAS')) return { ...d, currency: 'USD', usd_rate: null, services: changeCurrency(d.services, d.type, cur, 'USD') }
    if (!IS_INT && cur !== 'CUP' && cur !== 'USD' && cur !== 'AMBAS') return { ...d, currency: 'CUP', services: changeCurrency(d.services, d.type, cur, 'CUP') }
    return d
  })
  // ?paso=moneda: viene de la internacional porque su número es de Cuba; sigue donde estaba
  const [step, setStep] = useState(() =>
    !IS_INT && new URLSearchParams(window.location.search).get('paso') === 'moneda'
      && draft.name.trim().length >= 2 && draft.slug.length >= 3 && isCubanPhone(draft.whatsapp) ? 2 : 0)
  // Hacia dónde se va (para que el paso nuevo entre por la derecha o por la izquierda)
  const prevStep = useRef(0)
  const dir = step >= prevStep.current ? 1 : -1
  useEffect(() => {
    prevStep.current = step
  }, [step])
  // Tipo recién elegido: da un saltito antes de pasar al siguiente paso
  const [picked, setPicked] = useState<string | null>(null)
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'taken'>('idle')
  const [slugTouched, setSlugTouched] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ id: string; slug: string } | null>(null)
  // Medición del embudo (ver lib/analytics.ts): quién llega y hasta qué paso del asistente
  // Días de prueba y precio: los que se configuran en el administrador
  // Hasta que lleguen del servidor no se dice cuántos días (antes decía "3" aunque fueran 15)
  const [prices, setPrices] = useState<Prices>({ basico: DEFAULT_PRICE, plus: DEFAULT_PRICE, ultra: DEFAULT_TEAM_PRICE, trial_days: undefined })
  useEffect(() => {
    track('visita', { page: 'crear' })
    supabase.rpc('get_public_prices').then(({ data }) => data && setPrices(data as Prices))
  }, [])
  useEffect(() => {
    track('crear_paso', { step })
  }, [step])
  const [needsConfirm, setNeedsConfirm] = useState(false)

  useEffect(() => {
    document.title = tx('Crear mi app · Citora')
  }, [])

  // Vista previa del color elegido
  useEffect(() => setBrandColor(draft.color), [draft.color])

  // Guarda el borrador en el móvil
  useEffect(() => {
    if (!done) saveDraft(draft)
  }, [draft, done])

  // Si la sesión abierta ya tiene un negocio (o es el administrador), se pregunta qué hacer:
  // cada cuenta tiene un solo negocio, así que para crear otra app hay que usar otro correo
  const [existing, setExisting] = useState<{ name: string; admin: boolean } | null>(null)
  useEffect(() => {
    if (!session || done) {
      setExisting(null)
      return
    }
    ;(async () => {
      const [{ data: biz }, { data: isAdmin }] = await Promise.all([
        supabase.from('businesses').select('name').eq('owner_id', session.user.id).maybeSingle(),
        supabase.rpc('is_platform_admin'),
      ])
      if (biz || isAdmin) setExisting({ name: (biz as { name: string } | null)?.name || '', admin: Boolean(isAdmin) })
    })()
  }, [session, done])

  const signOutForNew = async () => {
    await supabase.auth.signOut()
    setExisting(null)
    setStep(0)
    // Empieza de cero, pero sigue viniendo invitado
    setDraft((d) => ({ ...newDraft('otro', IS_INT ? 'USD' : 'CUP'), ref: d.ref }))
  }

  // Comprueba si el enlace está libre
  useEffect(() => {
    if (!draft.slug || draft.slug.length < 3) {
      setSlugState('idle')
      return
    }
    setSlugState('checking')
    // Solo vale la respuesta del último enlace escrito (una anterior puede llegar más tarde)
    let current = true
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc('check_slug_available', { p_slug: draft.slug })
      if (!current) return
      // Si la comprobación falla (sin conexión, sesión caducada...), no se bloquea: al crear la
      // app el servidor vuelve a comprobarlo y avisa si de verdad está ocupado
      if (error) console.warn('No se pudo comprobar el enlace', error)
      setSlugState(error ? 'idle' : data ? 'ok' : 'taken')
    }, 400)
    return () => {
      current = false
      clearTimeout(t)
    }
  }, [draft.slug])

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  const slots = useMemo(() => draftSlots(draft), [draft])
  const mode = draft.currency || 'CUP'
  const main = currencyFields(mode).currency
  const rate = mode === 'AMBAS' ? Number(draft.usd_rate) || 0 : 0

  const goesToCuba = IS_INT && marketForPhone(draft.whatsapp) === 'cu'

  const stepValid = (): string | null => {
    if (step === 1) {
      if (draft.name.trim().length < 2) return tx('Escribe el nombre de tu negocio.')
      if (draft.slug.length < 3) return tx('Elige el enlace de tu app (mínimo 3 caracteres).')
      if (slugState === 'taken') return tx('Ese enlace ya está en uso. Prueba otro.')
      if (cleanPhone(draft.whatsapp).length < 8) return tx('Escribe tu número de WhatsApp con el código del país (ej. {v}).', { v: IS_INT ? '1 305 555 1234' : '53 5555 5555' })
      // 8 cifras sin código: puede ser de Cuba o de Centroamérica, y sin él los enlaces de WhatsApp no abren
      if (IS_INT && !goesToCuba && isCubanPhone(draft.whatsapp)) return tx('Escribe el número con el código del país delante. Si es de Cuba, empieza por 53.')
      // La versión de Cuba es para negocios con WhatsApp de Cuba (ver market.ts)
      if (!IS_INT && !isCubanPhone(draft.whatsapp)) return tx('Ese número no es de Cuba. Si tu negocio está fuera de Cuba, créalo en la versión internacional (enlace debajo del WhatsApp).')
    }
    if (step === 2 && mode === 'AMBAS' && !(rate > 0)) return tx('Escribe la tasa del dólar: cuántos CUP vale 1 USD.')
    if (step === 3) {
      const valid = draft.services.filter((s) => s.name.trim())
      if (valid.length === 0) return tx('Añade al menos un servicio.')
    }
    if (step === 4) {
      if (draft.days.length === 0) return tx('Elige al menos un día de trabajo.')
      if (slots.length === 0) return tx('Añade al menos un turno.')
    }
    return null
  }

  const next = async () => {
    const msg = stepValid()
    if (msg) {
      setError(msg)
      return
    }
    setError(null)
    if (step === 1 && goesToCuba) {
      saveDraft(draftToCuba(draft))
      rememberCuba(180)
      // Recarga: la otra versión arranca con lo suyo
      window.location.assign(`${marketBase('cu')}crear?paso=moneda`)
      return
    }
    // Si antes lo saltó y ahora lo rellena, ya no cuenta como saltado
    const sk = SKIP[step]
    const d = sk && draft.skipped?.includes(sk.key) ? { ...draft, skipped: draft.skipped.filter((k) => k !== sk.key) } : draft
    if (d !== draft) setDraft(d)
    await advance(d)
  }

  const advance = async (d: Draft) => {
    if (step === 4 && session) {
      await finish(d)
      return
    }
    setStep((s) => s + 1)
    window.scrollTo(0, 0)
  }

  /** "Saltar": se queda con lo de siempre para ese paso y se le recuerda en su panel */
  const skip = async () => {
    const sk = SKIP[step]
    if (!sk) return
    setError(null)
    let patch: Partial<Draft>
    if (sk.key === 'moneda') {
      patch = { currency: 'CUP', usd_rate: null, services: changeCurrency(draft.services, draft.type, mode, 'CUP') }
    } else if (sk.key === 'servicios') {
      patch = { services: newDraft(draft.type, mode).services }
    } else {
      const base = newDraft(draft.type, mode)
      patch = { days: base.days, mode: 'intervalo', open: '09:00', close: '18:00', every: base.every, capacity: 1 }
    }
    const d: Draft = { ...draft, ...patch, skipped: Array.from(new Set([...(draft.skipped || []), sk.key])) }
    setDraft(d)
    track('paso_saltado', { step })
    await advance(d)
  }

  const finish = async (d: Draft = draft) => {
    setBusy(true)
    setError(null)
    try {
      const created = await createBusinessFromDraft(d)
      setDone({ id: created.id, slug: created.slug })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const signUpAndCreate = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError(tx('Escribe un correo válido.'))
    if (password.length < 6) return setError(tx('La contraseña debe tener al menos 6 caracteres.'))
    setBusy(true)
    setError(null)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${siteUrl()}panel` },
      })
      if (error) throw error
      if (!data.session) {
        // El proyecto pide confirmar el correo: el borrador queda guardado y se crea al entrar
        setNeedsConfirm(true)
        return
      }
      const created = await createBusinessFromDraft(draft)
      setDone({ id: created.id, slug: created.slug })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (done) return <Welcome id={done.id} slug={done.slug} draft={draft} trialDays={trialDaysOf(prices) ?? null} />

  if (existing && session) {
    return (
      <Shell>
        <div className="card space-y-4 text-center">
          <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('Ya tienes la sesión abierta')}</h1>
          <p className="text-slate-600">
            {tx('Estás conectado como')}{' '}<b>{session.user.email}</b>
            {existing.name ? <>{tx(', que ya tiene la app')}{' '}<b>{existing.name}</b></> : existing.admin ? <> {tx('(administrador)')}</> : null}{tx('. Cada cuenta tiene una sola app: para crear otra, usa otro correo.')}
          </p>
          <Button block size="lg" onClick={signOutForNew}>{tx('Cerrar sesión y crear otra cuenta')}</Button>
          <Button block variant="secondary" onClick={() => navigate(existing.admin && !existing.name ? '/admin' : '/panel')}>
            {existing.admin && !existing.name ? tx('Ir al panel de administrador') : tx('Ir a mi panel')}
          </Button>
        </div>
      </Shell>
    )
  }

  if (needsConfirm) {
    return (
      <Shell>
        <div className="card text-center">
          <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('Revisa tu correo')}</h1>
          <p className="mt-2 text-slate-600">
            {tx('Te enviamos un enlace a')}{' '}<b>{email}</b> {tx('para confirmar tu cuenta. Al confirmarlo, entra y tu app se creará con todo lo que pusiste.')}
          </p>
          <Link to="/entrar" className="lp-cta mt-6 inline-flex min-h-12 items-center rounded-2xl px-6 font-bold">{tx('Ir a entrar')}</Link>
        </div>
      </Shell>
    )
  }

  const totalSteps = session ? 5 : 6
  const skipLabel = SKIP[step]?.label

  return (
    <Shell preview={<LivePreview draft={draft} slots={slots} main={main} step={step} />}>
      <Progress step={step} total={totalSteps} />

      <div key={step} className={dir > 0 ? 'cr-in-right' : 'cr-in-left'}>
      {step === 0 && draft.ref && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-emerald-50 p-3.5 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200">
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S10.5 3 8 4s0 3 4 3zM12 7s1.5-4 4-3 0 3-4 3z" /></svg>
          {tx('Vienes invitado por otro negocio: cuando pagues tu primer mes, te regalamos otro.')}
        </div>
      )}
      {step === 0 && (
        <section>
          <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('¿Qué tipo de negocio tienes?')}</h1>
          <p className="mt-3 text-lg leading-relaxed text-slate-600">{tx('Te preparamos servicios, precios y horario típicos para empezar. Podrás cambiarlo todo.')}</p>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {BUSINESS_TYPES.map((t, i) => (
              <button
                key={t.key}
                type="button"
                style={{ ['--i' as string]: i }}
                onClick={() => {
                  // El código de invitación (ref) se conserva: si no, el que invita no gana su mes
                  setDraft((d) => ({ ...newDraft(t.key, d.currency), name: d.name, slug: d.slug, whatsapp: d.whatsapp, address: d.address, color: d.color, ref: d.ref }))
                  setPicked(t.key)
                  setTimeout(() => {
                    setPicked(null)
                    setStep(1)
                  }, prefersReducedMotion() ? 0 : 380)
                }}
                aria-pressed={draft.type === t.key}
                className={`cr-stagger group flex flex-col items-start gap-4 rounded-2xl bg-white p-4 text-left ${picked === t.key ? 'cr-picked' : ''} shadow-[0_0_0_1px_rgb(17_24_39/0.09)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_0_0_1.5px_#d9461f,0_18px_34px_-20px_rgb(217_70_31/0.55)] active:scale-[0.98] ${draft.type === t.key ? 'shadow-[0_0_0_2px_#d9461f] bg-[#fff6f2]' : ''}`}
              >
                <span className={`cr-icon flex h-12 w-12 items-center justify-center rounded-xl transition duration-300 ${draft.type === t.key ? 'bg-[#d9461f] text-white' : 'bg-[#fff1ec] text-[#c93c19] group-hover:bg-[#d9461f] group-hover:text-white'}`}><TypeIcon kind={t.key} className="h-6 w-6" /></span>
                <span className="font-bold">{t.name}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-4">
          <div>
            <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('Tu negocio')}</h1>
            <p className="mt-3 text-lg leading-relaxed text-slate-600">{tx('Así te verán tus clientes cuando abran tu enlace.')}</p>
          </div>
          <Field label={tx('Nombre del negocio')}>
            <input
              className="input"
              value={draft.name}
              maxLength={60}
              placeholder={tx('Ej. Barbería Leo')}
              onChange={(e) => {
                const name = e.target.value
                update(slugTouched ? { name } : { name, slug: slugify(name) })
              }}
            />
          </Field>
          <Field
            label={tx('Enlace de tu app')}
            error={slugState === 'taken' ? tx('Ese enlace ya está en uso o no es válido.') : null}
            hint={
              slugState === 'ok' ? <span key={draft.slug} className="lp-bump font-medium text-emerald-700">{tx('✓ Disponible')}</span>
                : slugState === 'checking' ? tx('Comprobando…')
                  : tx('Solo letras, números y guiones.')
            }
          >
            <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-slate-900 focus-within:ring-[3px] focus-within:ring-slate-900/10">
              <span className="shrink-0 bg-slate-50 py-2.5 pl-3 pr-1 text-sm text-slate-500">{siteUrl().replace(/^https?:\/\//, '')}</span>
              <input
                className="w-full min-w-0 bg-transparent py-2.5 pr-3 text-base outline-none"
                value={draft.slug}
                maxLength={40}
                onChange={(e) => {
                  setSlugTouched(true)
                  update({ slug: slugify(e.target.value) })
                }}
              />
            </div>
          </Field>
          <Field label={tx('WhatsApp del negocio')} hint={tx('Con el código del país. Ej: {v}. Tus clientes te escribirán aquí.', { v: IS_INT ? '1 305 555 1234' : '53 5555 5555' })}>
            <input className="input" inputMode="tel" value={draft.whatsapp} placeholder={IS_INT ? '1 305 555 1234' : '53 5555 5555'} onChange={(e) => update({ whatsapp: e.target.value })} />
          </Field>
          {!IS_INT && cleanPhone(draft.whatsapp).length >= 8 && !isCubanPhone(draft.whatsapp) && (
            <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
              <p><b>{tx('Ese número no es de Cuba.')}</b> {tx('Esta versión de Citora es para negocios en Cuba.')}</p>
              {/* Recarga: la otra versión arranca con lo suyo. El borrador se guarda en el móvil y sigue allí. */}
              <a href={`${marketBase('int')}crear`} className="mt-1 inline-block font-semibold text-amber-900 underline">
                {tx('¿Tu negocio está fuera de Cuba? Créalo en la versión internacional →')}
              </a>
            </div>
          )}
          {/* La versión la decide el número: al pulsar «Siguiente» sigue en /cu/ (ver next) */}
          {goesToCuba && (
            <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
              <b>{tx('Tu número es de Cuba.')}</b> {tx('Al pulsar «Siguiente» seguirás en la versión de Cuba, con precios en CUP.')}
            </p>
          )}
          <Field label={tx('Dirección (opcional)')}>
            <input className="input" value={draft.address} maxLength={120} placeholder={tx('Calle, número, municipio')} onChange={(e) => update({ address: e.target.value })} />
          </Field>
          <div>
            <span className="label">{tx('Color de tu app')}</span>
            <ColorPicker value={draft.color} onChange={(c) => update({ color: c })} />
            <p className="mt-2 text-xs text-slate-500">{tx('Después podrás añadir degradados, foto de portada y más desde tu panel.')}</p>
          </div>
          <div className="lg:hidden" style={brandVars(draft.color)}>
            <MiniPreview draft={draft} />
          </div>
        </section>
      )}

      {step === 2 && (
        <section>
          <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('¿En qué moneda cobras?')}</h1>
          <p className="mt-3 text-lg leading-relaxed text-slate-600">{tx('Es la moneda en la que tus clientes verán tus precios.')}</p>
          <div className={IS_INT ? 'mt-5 grid gap-3 sm:grid-cols-2' : 'mt-5 space-y-3'}>
            {currencyOptions(IS_INT).map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => update({ currency: c.key, services: changeCurrency(draft.services, draft.type, mode, c.key) })}
                aria-pressed={mode === c.key}
                className={`card flex w-full items-center justify-between gap-3 text-left transition hover:ring-2 hover:ring-[#d9461f]/50 ${mode === c.key ? '!border-[#d9461f] bg-[#fff6f2] ring-2 ring-[#d9461f]' : ''}`}
              >
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${mode === c.key ? 'border-[#d9461f] bg-[#d9461f] text-white' : 'border-slate-300'}`} aria-hidden>
                  {mode === c.key && (
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold">{c.name}</span>
                  <span className="block text-sm text-slate-500">{c.hint}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-slate-600">
                  {IS_INT ? null : c.key === 'CUP' ? price(1500, 'CUP') : price(5, 'USD', c.key === 'AMBAS' ? rate || 300 : null)}
                </span>
              </button>
            ))}
          </div>
          {mode === 'AMBAS' && (
            <div className="card mt-4">
              <Field label={tx('Tasa del dólar de hoy')} hint={tx('Pondrás tus precios en USD y tus clientes verán también su cambio en CUP. Podrás actualizar la tasa cuando quieras desde tu panel.')}>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 font-semibold text-slate-600">{tx('1 USD =')}</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    step="any"
                    inputMode="decimal"
                    placeholder={tx('Ej. 300')}
                    value={draft.usd_rate ?? ''}
                    onChange={(e) => update({ usd_rate: e.target.value === '' ? null : Number(e.target.value) })}
                  />
                  <span className="shrink-0 font-semibold text-slate-600">CUP</span>
                </div>
              </Field>
            </div>
          )}
        </section>
      )}

      {step === 3 && (
        <section>
          <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('Tus servicios')}</h1>
          <p className="mt-3 text-lg leading-relaxed text-slate-600">
            {tx('Te dejamos estos de ejemplo. Cambia lo que no sea igual que en tu negocio (precios en')}{' '}{main}).
            {rate > 0 && tx(' Tus clientes verán también el cambio en CUP (1 USD = {money}).', { money: money(rate, 'CUP') })}
          </p>
          <div className="mt-5 space-y-3">
            {draft.services.map((s, i) => (
              <div key={i} className="card cr-row-in space-y-2">
                <div className="flex gap-2">
                  <input
                    className="input"
                    value={s.name}
                    placeholder={tx('Nombre del servicio')}
                    maxLength={80}
                    onChange={(e) => update({ services: draft.services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                  />
                  <button
                    type="button"
                    onClick={() => update({ services: draft.services.filter((_, j) => j !== i) })}
                    className="shrink-0 rounded-xl px-3 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label={tx('Quitar servicio')}
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-medium text-slate-600">{tx('Precio (')}{main})
                    <input
                      className="input mt-1"
                      type="number"
                      min={0}
                      step="any"
                      inputMode="decimal"
                      value={s.price || ''}
                      placeholder="0"
                      onChange={(e) => update({ services: draft.services.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)) })}
                    />
                    {rate > 0 && s.price > 0 && <span className="mt-1 block text-slate-400">≈ {money(Math.round(s.price * rate), 'CUP')}</span>}
                  </label>
                  <label className="text-xs font-medium text-slate-600">{tx('Duración')}
                    <select
                      className="input mt-1"
                      value={s.duration_min}
                      onChange={(e) => update({ services: draft.services.map((x, j) => (j === i ? { ...x, duration_min: Number(e.target.value) } : x)) })}
                    >
                      {[15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240].map((m) => <option key={m} value={m}>{duration(m)}</option>)}
                    </select>
                  </label>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              block
              onClick={() => update({ services: [...draft.services, { name: '', price: 0, duration_min: 60 }] })}
            >
              {tx('+ Añadir servicio')}
            </Button>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="space-y-5">
          <div>
            <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('¿Cuándo trabajas?')}</h1>
            <p className="mt-3 text-lg leading-relaxed text-slate-600">{tx('Tus clientes solo podrán reservar en estos días y horas.')}</p>
          </div>
          <div>
            <span className="label">{tx('Días de trabajo')}</span>
            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((w) => {
                const on = draft.days.includes(w)
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => update({ days: on ? draft.days.filter((d) => d !== w) : [...draft.days, w] })}
                    aria-pressed={on}
                    className={`min-h-11 rounded-xl text-sm font-bold transition ${on ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-400'}`}
                  >
                    {WEEKDAYS_SHORT[w]}
                  </button>
                )
              })}
            </div>
          </div>
          <div>
            <span className="label">{tx('¿Cómo das las citas?')}</span>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['turnos', tx('Turnos fijos'), tx('Ej. 10:00 y 13:00')],
                ['intervalo', tx('Cada cierto tiempo'), tx('Ej. cada 30 min')],
              ] as const).map(([k, t, d]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => update({ mode: k })}
                  aria-pressed={draft.mode === k}
                  className={`card text-left transition ${draft.mode === k ? '!border-[#d9461f] bg-[#fff6f2] ring-2 ring-[#d9461f]' : 'hover:ring-2 hover:ring-[#d9461f]/40'}`}
                >
                  <p className="font-semibold">{t}</p>
                  <p className="text-sm text-slate-500">{d}</p>
                </button>
              ))}
            </div>
          </div>
          {draft.mode === 'turnos' ? (
            <div className="card">
              <span className="label">{tx('Horas de los turnos')}</span>
              <TimeChips value={draft.turnos} onChange={(turnos) => update({ turnos })} />
            </div>
          ) : (
            <div className="card">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="text-xs font-medium text-slate-600">{tx('Abres')}
                  <input type="time" className="input mt-1" value={draft.open} onChange={(e) => update({ open: e.target.value })} />
                </label>
                <label className="text-xs font-medium text-slate-600">{tx('Cierras')}
                  <input type="time" className="input mt-1" value={draft.close} onChange={(e) => update({ close: e.target.value })} />
                </label>
                <label className="col-span-2 text-xs font-medium text-slate-600 sm:col-span-1">{tx('Una cita cada')}
                  <select className="input mt-1" value={draft.every} onChange={(e) => update({ every: Number(e.target.value) })}>
                    {[15, 20, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} {tx('min')}</option>)}
                  </select>
                </label>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                {tx('Turnos:')}{' '}<span className="font-medium">{slots.length ? slots.join(' · ') : 'ninguno'}</span>
              </p>
            </div>
          )}
          <div className="card space-y-3">
            <div>
              <span className="label">{tx('Clientes por turno')}</span>
              <p className="text-sm text-slate-500">{tx('¿Cuántos clientes puedes atender a la misma hora? Por ejemplo, si trabajan 2 manicuras a la vez, pon 2.')}</p>
            </div>
            <CapacityStepper value={draft.capacity || 1} onChange={(n) => update({ capacity: n })} />
          </div>
          <p className="text-sm text-slate-500">
            {tx('Si un servicio dura más que un turno, el sistema bloquea solo los turnos que se solapan. Podrás poner horarios distintos por día y días cerrados desde tu panel.')}
          </p>
        </section>
      )}

      {step === 5 && !session && (
        <section className="space-y-4">
          <div>
            <h1 className="lp-h text-3xl sm:text-[2.6rem]">{tx('Crea tu cuenta')}</h1>
            <p className="mt-3 text-lg leading-relaxed text-slate-600">{tx('Con este correo y contraseña entrarás a tu panel.')}</p>
          </div>
          <Field label={tx('Correo electrónico')}>
            <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tucorreo@ejemplo.com" />
          </Field>
          <Field label={tx('Contraseña')} hint={tx('Mínimo 6 caracteres.')}>
            <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {(draft.skipped || []).length > 0 && (
            <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
              <b>{tx('Dejaste para después:')}</b> {(draft.skipped || []).map((k) => SKIP_NAMES[k]).join(', ')}{tx('. Te lo recordaremos en tu panel.')}
            </div>
          )}
          <div className="card bg-slate-50">
            <p className="text-sm text-slate-700">
              <b>{draft.name}</b> · {draft.services.filter((s) => s.name.trim()).length} {tx('servicios · desde')}{' '}{money(Math.min(...draft.services.filter((s) => s.name.trim()).map((s) => s.price)), main)}
            </p>
            <p className="mt-1 text-sm text-slate-600">{trialDaysOf(prices) ? tx('Tendrás {trial_days} días gratis con todo incluido.', { trial_days: trialDaysOf(prices) }) : tx('Empiezas con una prueba gratis con todo incluido.')} {IS_INT
                ? tx('Después eliges: Básico ({basic}/mes), Pro ({pro}/mes) o Equipo, si trabajas con más personas ({team}/mes).', { basic: money(prices.int_inicio ?? 7.99, 'USD'), pro: money(prices.int_basico ?? 12.99, 'USD'), team: money(prices.int_ultra ?? 23.5, 'USD') })
                : <>{tx('Después eliges: Solo (')}{money(prices.basico, 'CUP')}{tx('/mes) o Equipo, si trabajas con más personas (')}{money(prices.ultra, 'CUP')}{tx('/mes).')}</>}</p>
          </div>
          <p className="text-sm text-slate-500">
            {tx('¿Ya tienes cuenta?')}{' '}<Link to="/entrar" className="font-bold text-slate-900 underline decoration-[#f0532e] decoration-2 underline-offset-4">{tx('Entra')}</Link> {tx('y tu app se creará con estos datos.')}
          </p>
        </section>
      )}

      </div>

      {error && <div className="mt-5"><Alert>{error}</Alert></div>}

      {step > 0 && (
        <div className="sticky bottom-0 -mx-4 mt-8 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur safe-bottom lg:static lg:mx-0 lg:border-t-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => { setError(null); setStep((s) => s - 1) }} disabled={busy}>
              {tx('Atrás')}
            </Button>
            {step < 5 ? (
              <Primary onClick={next} loading={busy} disabled={step === 1 && slugState === 'checking'}>
                {step === 4 && session ? tx('Crear mi app') : tx('Siguiente')}
              </Primary>
            ) : (
              <Primary onClick={signUpAndCreate} loading={busy}>{tx('Crear mi app')}</Primary>
            )}
          </div>
          {(step === 5 || (step === 4 && session)) && (
            <p className="mt-2 text-center text-xs text-slate-500">
              {tx('Al crear tu app aceptas los')}{' '}
              <Link to="/terminos" target="_blank" className="font-semibold underline">{tx('Términos de uso')}</Link>{' '}
              {tx('y la')}{' '}
              <Link to="/privacidad" target="_blank" className="font-semibold underline">{tx('Política de privacidad')}</Link>.
            </p>
          )}
          {skipLabel && (
            <button
              type="button"
              onClick={skip}
              disabled={busy}
              className="mt-2 w-full rounded-xl py-2.5 text-[15px] font-semibold text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
            >
              {skipLabel}
            </button>
          )}
        </div>
      )}
    </Shell>
  )
}

/** Variables de color de marca para un trozo de la página (el asistente va en el coral de Citora; la vista
 *  previa, en el color que elige el negocio) */
function brandVars(hex: string | null | undefined): CSSProperties {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  const rgb: [number, number, number] = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [240, 83, 46]
  return { ['--brand-rgb' as string]: rgb.join(' '), ['--brand-ink-rgb' as string]: inkRgb(rgb).join(' ') } as CSSProperties
}
const CITORA_VARS = brandVars('#ff6b1a')

function Logo() {
  return <span className="lp-h text-2xl">Citora<span className="text-[#f0532e]">.</span></span>
}

/** Marco del asistente: en ordenador, el formulario a la izquierda y la vista previa en vivo a la derecha */
function Shell({ children, preview }: { children: ReactNode; preview?: ReactNode }) {
  return (
    <div className="lp lpx-app relative min-h-dvh">
      <NightBackdrop />
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Link to="/" className="flex min-h-11 items-center" aria-label="Citora"><Logo /></Link>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <span className="hidden text-sm text-slate-600 sm:inline">{tx('¿Ya tienes cuenta?')}</span>
            <Link to="/entrar" className="flex min-h-11 items-center rounded-full px-4 text-sm font-bold text-slate-900 hover:bg-slate-100">{tx('Entrar')}</Link>
          </div>
        </div>
      </header>
      <div className={`relative mx-auto max-w-6xl px-4 ${preview ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-20' : ''}`}>
        <main className={`ui-page w-full max-w-xl py-8 sm:py-12 ${preview ? 'mx-auto lg:mx-0' : 'mx-auto'}`} style={CITORA_VARS}>{children}</main>
        {preview && (
          <aside className="lpx-keep hidden lg:block">
            <div className="sticky top-20 py-12">{preview}</div>
          </aside>
        )}
      </div>
    </div>
  )
}

/** Los pasos: en ordenador, con su nombre; en el móvil, una barra por tramos */
function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="mb-10">
      <ol className="hidden items-center sm:flex" aria-label={tx('Pasos')}>
        {STEPS.slice(0, total).map((name, i) => {
          const done = i < step
          const now = i === step
          return (
            <li key={name} className={`flex items-center ${i < total - 1 ? 'flex-1' : ''}`} aria-current={now ? 'step' : undefined}>
              <span className="flex items-center gap-2">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition duration-500 ${done ? 'bg-[#d9461f] text-white' : now ? 'bg-slate-900 text-white shadow-[0_0_0_4px_rgb(17_24_39/0.1)]' : 'bg-slate-100 text-slate-500'}`}>
                  {done ? <svg viewBox="0 0 24 24" className="lp-bump h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg> : i + 1}
                </span>
                <span className={`text-sm font-semibold ${now ? 'text-slate-900' : 'hidden text-slate-500 lg:inline'}`}>{name}</span>
              </span>
              {i < total - 1 && (
                <span className="relative mx-2.5 h-0.5 flex-1 overflow-hidden rounded-full bg-slate-200" aria-hidden>
                  <span className="absolute inset-0 origin-left rounded-full bg-[#d9461f] transition-transform duration-700" style={{ transform: `scaleX(${done ? 1 : 0})` }} />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div className="sm:hidden">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-bold text-slate-900">{tx('Paso {n} de {t}', { n: step + 1, t: total })} · {STEPS[step]}</span>
          <span className="shrink-0 text-xs font-semibold text-slate-500">{step === total - 1 ? tx('Último paso') : TIME_LEFT[step]}</span>
        </div>
        <div className="mt-2.5 flex gap-1.5">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= step ? 'bg-[#d9461f]' : 'bg-slate-200'}`} />
          ))}
        </div>
      </div>
      <p className="mt-3 hidden text-xs font-semibold text-slate-500 sm:block">{step === total - 1 ? tx('Último paso') : TIME_LEFT[step]}</p>
    </div>
  )
}

function Primary({ children, loading, disabled, onClick }: { children: ReactNode; loading?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled || loading} className="lp-cta inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-5 text-[1.05rem] font-bold disabled:cursor-not-allowed disabled:opacity-60">
      {loading && <Spinner small />}
      {children}
      {!loading && <svg viewBox="0 0 24 24" className="lp-nudge h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>}
    </button>
  )
}

/** Días de trabajo en corto: «Lun – Sáb» si van seguidos, si no la lista */
function daysLabel(days: number[]): string {
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d))
  if (order.length === 0) return tx('Sin días')
  const idx = order.map((d) => [1, 2, 3, 4, 5, 6, 0].indexOf(d))
  const consecutive = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1)
  if (consecutive && order.length > 2) return `${WEEKDAYS_SHORT[order[0]]} – ${WEEKDAYS_SHORT[order[order.length - 1]]}`
  return order.map((d) => WEEKDAYS_SHORT[d]).join(' · ')
}

/**
 * La web del negocio tal como la verán sus clientes, en un móvil, mientras la va creando. Se resalta la
 * parte del paso en el que está (negocio, servicios u horario). Va en el color que elige el negocio.
 */
function LivePreview({ draft, slots, main, step, url }: { draft: Draft; slots: string[]; main: string; step: number; url?: string }) {
  const services = draft.services.filter((s) => s.name.trim()).slice(0, 3)
  // El color anterior queda debajo mientras el nuevo inunda la cabecera
  const prevColor = useRef(draft.color)
  const under = prevColor.current
  useEffect(() => {
    prevColor.current = draft.color
  }, [draft.color])
  const focus = (on: boolean) => `rounded-2xl transition duration-500 ${on ? 'shadow-[0_0_0_2px_#f0532e,0_0_0_6px_rgb(240_83_46/0.15)]' : ''}`
  return (
    <div style={brandVars(draft.color)}>
      <p className="mb-4 flex items-center justify-center gap-2 text-sm font-semibold text-[#b8b2ac]">
        <span className="relative flex h-2 w-2" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
          <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        {url ? tx('Tu web ya está publicada') : tx('Vista previa en vivo')}
      </p>
      <div className="cr-float mx-auto w-[19.5rem] rounded-[2.8rem] bg-slate-900 p-2.5 shadow-[0_50px_90px_-40px_rgb(17_24_39/0.7)]">
        <div className="relative h-[37rem] overflow-hidden rounded-[2.2rem] bg-[#fafafa] text-slate-900">
          <div className="absolute left-1/2 top-2.5 z-20 h-[22px] w-[88px] -translate-x-1/2 rounded-full bg-slate-900" aria-hidden />
          <p className="truncate bg-white px-6 pb-2 pt-10 text-center text-[11px] text-slate-500">{(url || `${siteUrl()}${draft.slug || tx('tu-negocio')}`).replace(/^https?:\/\//, '')}</p>
          <div className="p-3">
            <div className={focus(step === 1)}>
              <div className="relative overflow-hidden rounded-2xl bg-brand px-4 py-5 text-white" style={brandVars(under)}>
                <span key={draft.color} className="cr-flood bg-brand" style={brandVars(draft.color)} aria-hidden />
                <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-white/20"><TypeIcon kind={draft.type} className="h-6 w-6" /></span>
                <p className="relative mt-3 truncate text-xl font-extrabold leading-tight">{draft.name.trim() || tx('Tu negocio')}</p>
                <p className="relative mt-0.5 truncate text-xs text-white">{businessType(draft.type).name}{draft.address.trim() ? ` · ${draft.address.trim()}` : ''}</p>
              </div>
            </div>
            <div className={`mt-3 bg-white p-3 ring-1 ring-slate-200/70 ${focus(step === 3)}`}>
              <p className="text-xs font-bold text-slate-500">{tx('Servicios')}</p>
              <ul className="mt-1 divide-y divide-slate-100">
                {services.length === 0 && <li className="py-2 text-xs text-slate-500">{tx('Aquí saldrán tus servicios')}</li>}
                {services.map((sv, i) => (
                  <li key={i} className="cr-row-in flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{sv.name}</span>
                      <span className="block text-[11px] text-slate-500">{duration(sv.duration_min)}</span>
                    </span>
                    {sv.price > 0 && <span className="shrink-0 text-sm font-bold tabular-nums">{money(sv.price, main)}</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className={`mt-3 bg-white p-3 ring-1 ring-slate-200/70 ${focus(step === 4)}`}>
              <p className="flex items-center justify-between text-xs font-bold text-slate-500"><span>{tx('Horas libres')}</span><span className="font-semibold">{daysLabel(draft.days)}</span></p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {slots.slice(0, 3).map((h, i) => <span key={h} style={{ ['--i' as string]: i }} className="cr-stagger rounded-lg bg-slate-100 py-1.5 text-center text-[11px] font-semibold tabular-nums">{h}</span>)}
                {slots.length === 0 && <span className="col-span-3 text-xs text-slate-500">{tx('Elige tus días y horas')}</span>}
              </div>
            </div>
          </div>
          <div className="absolute inset-x-3 bottom-4">
            <div className="rounded-2xl bg-brand py-3 text-center text-sm font-bold text-white shadow-lg transition-colors duration-500">{tx('Reservar cita')}</div>
          </div>
        </div>
      </div>
      <p className="mx-auto mt-4 max-w-[19rem] text-center text-xs text-[#a8a29e]">{tx('Así verán tus clientes tu app. Todo se puede cambiar después desde tu panel.')}</p>
    </div>
  )
}

/** En el móvil, en el paso del negocio: un trozo de la vista previa debajo del formulario */
function MiniPreview({ draft }: { draft: Draft }) {
  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
      <p className="flex items-center gap-2 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
        <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />{tx('Vista previa en vivo')}
      </p>
      <div className="flex items-center gap-3 bg-brand px-4 py-4 text-white transition-colors duration-500">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20"><TypeIcon kind={draft.type} className="h-6 w-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-extrabold">{draft.name.trim() || tx('Tu negocio')}</span>
          <span className="block truncate text-xs text-white/85">{businessType(draft.type).name}</span>
        </span>
        <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-bold text-slate-900">{tx('Reservar')}</span>
      </div>
    </div>
  )
}

/**
 * Bienvenida al terminar: su negocio ya existe. Lo principal es el botón para ir a su panel; además
 * le ofrece el tutorial (no se abre solo) y ver su página como un cliente. A la derecha, su web ya publicada.
 */
function Welcome({ id, slug, draft, trialDays }: { id: string; slug: string; draft: Draft; trialDays: number | null }) {
  const navigate = useNavigate()
  const url = publicUrl(slug)
  const main = currencyFields(draft.currency || 'CUP').currency
  const later = (draft.skipped || []).filter((k) => k !== 'moneda')
  const slots = useMemo(() => draftSlots(draft), [draft])
  useEffect(() => {
    track('negocio_creado')
  }, [])

  const seePage = () => {
    window.open(url, '_blank', 'noopener')
    void saveOnboarding(id, { tools: [...DEFAULT_TOOLS], skipped: draft.skipped || [], steps: { ver: new Date().toISOString() } })
  }

  return (
    <div className="lp lpx-app relative min-h-dvh">
      <NightBackdrop />
      <Confetti />
      <header className="relative border-b border-slate-100">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5"><span className="flex min-h-11 items-center"><Logo /></span></div>
      </header>
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-20 lg:py-16">
        <div style={CITORA_VARS}>
          <svg viewBox="0 0 64 64" className="lp-pop h-16 w-16" aria-hidden>
            <circle cx="32" cy="32" r="32" fill="#ff6b1a" />
            <path className="cr-draw" d="M19 33l9 9 18-20" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1 className="lp-h mt-7 text-4xl sm:text-6xl">
            {tx('Te damos la bienvenida a')} <span className="lp-accent">{draft.name}</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
            {trialDays ? tx('Tus {trialDays} días gratis con todo incluido ya empezaron.', { trialDays }) : tx('Tu prueba gratis con todo incluido ya empezó.')}{' '}
            {tx('Tu web ya está publicada: comparte tu enlace y empieza a recibir reservas.')}
          </p>
          {later.length > 0 && (
            <p className="mt-6 max-w-lg rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
              {tx('Dejaste')}{' '}<b>{later.map((k) => (k === 'servicios' ? tx('los servicios') : tx('el horario'))).join(' y ')}</b> {tx('para después. Revísalo antes de compartir tu enlace: te lo recordamos en tu panel.')}
            </p>
          )}
          <div className="mt-9 max-w-lg space-y-3">
            {/* Lo principal: entrar a su panel, bien a la vista */}
            <Link to={panelPath(slug)} className="lp-cta flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-6 text-[1.15rem] font-bold">
              <Icon name="panel" /> {tx('Ir a mi panel')}
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
            </Link>
            <p className="pb-2 text-center text-xs text-slate-500">{tx('Ahí ves tus citas y cambias tus servicios, precios y horario.')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button block size="lg" variant="secondary" onClick={() => navigate(`${panelPath(slug)}?tutorial=1`)}>
                <Icon name="sparkles" /> {tx('Hacer el tutorial · 2 minutos')}
              </Button>
              <Button block size="lg" variant="secondary" onClick={seePage}>
                <Icon name="eye" /> {tx('Ver mi página como un cliente')}
              </Button>
            </div>
          </div>
        </div>
        <div className="lpx-keep lp-fade-in" style={{ ['--i' as string]: 2 }}>
          <LivePreview draft={draft} slots={slots} main={main} step={-1} url={url} />
        </div>
      </div>
    </div>
  )
}

/** Confeti al terminar: cae una vez, en los colores de Citora (no se ve con «reducir movimiento») */
const CONFETTI_COLORS = ['#ff6b1a', '#ffb07a', '#f7f2ec', '#ffd166', '#ff8a3d', '#c2410c']
function Confetti() {
  const pieces = useMemo(
    () => Array.from({ length: 42 }, (_, i) => ({
      left: `${(i * 37) % 100}%`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      d: `${((i * 53) % 90) / 100}s`,
      t: `${2.2 + ((i * 29) % 15) / 10}s`,
      dx: `${((i * 71) % 160) - 80}px`,
      rot: `${360 + ((i * 97) % 540)}deg`,
      round: i % 3 === 0,
    })),
    [],
  )
  return (
    <div className="cr-confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i key={i} style={{ left: p.left, background: p.color, borderRadius: p.round ? 9999 : 2, ['--d' as string]: p.d, ['--t' as string]: p.t, ['--dx' as string]: p.dx, ['--rot' as string]: p.rot } as CSSProperties} />
      ))}
    </div>
  )
}

function Icon({ name }: { name: 'sparkles' | 'eye' | 'panel' }) {
  const d = {
    sparkles: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
    eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
    panel: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  }[name]
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}
