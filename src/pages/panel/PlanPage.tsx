import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, CopyButton, LinkButton, LoadError, PageLoader, StatusBadge, WhatsAppIcon, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { calendarDaysLeft, fullDateFromIso, money, timeOf } from '../../lib/format'
import { shrinkImage, imageExt } from '../../lib/image'
import { includedIn, MODULES, PAID_PLANS, planName, PLANS, type PaidPlan } from '../../lib/plans'
import { supabase } from '../../lib/supabase'
import type { PaymentClaim, PlanKey } from '../../lib/types'
import { waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { PayPalPay } from './PayPalPay'
import { t } from '../../lib/i18n'
import { REFUND_DAYS, SUPPORT_EMAIL } from '../../lib/legal'
import { monthsDiscount, monthsTotal } from '../../lib/plans'
import { approx, visitorCurrency } from '../../lib/fx'

interface PaymentInfo {
  card_number: string
  card_holder: string
  card_phone: string
  admin_whatsapp: string
  /** Precios al mes en la moneda de su versión: CUP (Cuba) o USD (internacional). inicio = Básico (solo internacional) */
  inicio?: number | null
  basico: number
  plus: number
  ultra: number
  currency?: 'CUP' | 'USD'
  /** Descuento (%) por pagar 3 o más meses y 6 o más meses */
  discount_3m?: number
  discount_6m?: number
  /** Versión internacional: Client ID de PayPal para los botones de pago (vacío: aún no se puede pagar) */
  paypal_client_id?: string
  /** Versión internacional: tipos de cambio del día (unidades por 1 USD) para enseñar el precio aproximado */
  fx?: Record<string, number>
}

interface PaymentRow {
  id: string
  plan: PlanKey
  months: number
  amount: number | null
  currency?: 'CUP' | 'USD'
  paid_until: string
  created_at: string
}

export default function PlanPage({ blocked }: { blocked?: boolean }) {
  const { business, status, progress, staff, reloadBusiness } = usePanel()
  const team = staff.filter((s) => s.active).length
  // Plan que paga: el que ya tiene; si no, Equipo si ya usa equipo y Solo si no
  const [plan, setPlan] = useState<PaidPlan>(() => (status.plan === 'ultra' || (!status.plan && team > 0) ? 'ultra' : status.plan === 'inicio' && PAID_PLANS.includes('inicio') ? 'inicio' : 'basico'))
  // Prueba: cuántos días le quedan y qué parte ya usó (para la barra)
  const trialLeft = calendarDaysLeft(status.trial_ends_at, business.timezone)
  const trialTotal = Math.max(1, Math.round((new Date(status.trial_ends_at).getTime() - new Date(business.created_at).getTime()) / 86400000))
  const trialUsed = Math.min(100, Math.max(4, Math.round(((trialTotal - Math.max(trialLeft, 0)) / trialTotal) * 100)))
  const sinceDays = Math.max(1, Math.ceil((Date.now() - new Date(business.created_at).getTime()) / 86400000))
  // Prueba acabada sin pagar nunca: a los 5 días se borra sola (ver _purge_expired_trials en schema.sql)
  const purgeDay = status.status === 'vencido' && !status.paid_until && !business.comped
    ? fullDateFromIso(new Date(new Date(status.trial_ends_at).getTime() + 5 * 86400000).toISOString(), business.timezone)
    : null
  const [info, setInfo] = useState<PaymentInfo | null>(null)
  const [history, setHistory] = useState<PaymentRow[]>([])
  const [claims, setClaims] = useState<PaymentClaim[]>([])
  const [months, setMonths] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [proofPath, setProofPath] = useState<string | null>(null)
  const [another, setAnother] = useState(false)
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // La declaración pendiente más reciente: para que el dueño vea claro que ya nos llegó
  const sentClaim = claims.find((c) => c.status === 'pendiente') || null
  const inReview = Boolean(sentClaim || status.pending_claim)
  // Si algo no carga (conexión lenta), se dice y se puede reintentar: sin «Tus declaraciones» el dueño
  // podría creer que su pago no llegó
  const [loadFailed, setLoadFailed] = useState<{ info?: boolean; lists?: boolean }>({})
  const loadClaims = () =>
    supabase.from('payment_claims').select('*').order('created_at', { ascending: false }).limit(10).then(({ data, error }) => {
      if (error) return setLoadFailed((f) => ({ ...f, lists: true }))
      setClaims((data as PaymentClaim[]) || [])
    })
  const loadAll = () => {
    setLoadFailed({})
    supabase.rpc('get_payment_info').then(({ data, error }) => (error ? setLoadFailed((f) => ({ ...f, info: true })) : setInfo(data as PaymentInfo)))
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(12).then(({ data, error }) => {
      if (error) return setLoadFailed((f) => ({ ...f, lists: true }))
      setHistory((data as PaymentRow[]) || [])
    })
    loadClaims()
  }

  // También cuando cambia el estado (Panel lo mira cada poco): un comprobante recién aprobado o rechazado
  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.status, status.pending_claim])

  // Versión internacional: si un pago con PayPal se quedó a medias (PayPal cobró pero se cortó la
  // conexión antes de sumar los meses), al abrir esta página se apunta solo. No cobra nada nuevo.
  const reconciled = useRef(false)
  useEffect(() => {
    if (reconciled.current || info?.currency !== 'USD' || !info.paypal_client_id) return
    reconciled.current = true
    supabase.functions.invoke('paypal-checkout', { body: { action: 'reconcile' } }).then(async ({ data }) => {
      const until = (data as { paid_until?: string | null } | null)?.paid_until
      if (!until) return
      flash(t('¡Pago recibido! Tu app está pagada hasta el {fullDateFromIso}', { fullDateFromIso: fullDateFromIso(until, business.timezone) }))
      await reloadBusiness()
      supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(12).then(({ data }) => setHistory((data as PaymentRow[]) || []))
    })
  }, [info, business.timezone, reloadBusiness])

  if (!info) return loadFailed.info ? <LoadError onRetry={loadAll} /> : <PageLoader />

  // Moneda de la mensualidad: CUP en Cuba, USD en la versión internacional (citora-app.com)
  const cur = info.currency || 'CUP'
  const intl = cur === 'USD'
  // Internacional: «12,99 USD» (y no «$12,99», que en México o Colombia parece en pesos) y, al lado,
  // el aproximado en la moneda del negocio o, si cobra en USD, en la del país desde el que mira
  const fmt = (n: number) => (intl ? money(n, 'USD', false) : money(n, cur))
  const localCur = intl ? (business.currency && business.currency !== 'USD' ? business.currency : visitorCurrency()) : null
  const local = (n: number) => (intl ? approx(n, localCur, info.fx) : null)
  const priceOf = (k: PaidPlan) => Number(k === 'ultra' ? info.ultra : k === 'inicio' ? info.inicio ?? info.basico : info.basico)
  const price = priceOf(plan)
  // Con descuento si paga varios meses de una vez (el mismo cálculo que hace la base de datos)
  const amount = monthsTotal(price, months, info)
  const fullAmount = Math.round(price * months * 100) / 100
  const discount = monthsDiscount(months, info)

  // Pagado con PayPal: los meses ya están sumados (lo confirmó el servidor)
  const paidOnline = async (until: string) => {
    flash(t('¡Pago recibido! Tu app está pagada hasta el {fullDateFromIso}', { fullDateFromIso: fullDateFromIso(until, business.timezone) }))
    await reloadBusiness()
    supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(12).then(({ data }) => setHistory((data as PaymentRow[]) || []))
  }
  const message = [
    t('Hola, acabo de pagar la mensualidad de Citora ({months} {v}).', { months: months, v: months === 1 ? t('mes') : t('meses') }),
    t('Plan: *{name}*', { name: PLANS[plan].name }),
    t('Negocio: *{name}*', { name: business.name }),
    t('Código: *{code}*', { code: business.code }),
    t('Importe: *{money}*', { money: money(amount, cur) }),
    t('Te adjunto la captura del pago.'),
  ].join('\n')

  const uploadProof = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const blob = await shrinkImage(file, 1000)
      const path = `${business.id}/pago-${Date.now()}.${imageExt(blob)}`
      const { error: upErr } = await supabase.storage.from('payment-proofs').upload(path, blob, { contentType: blob.type })
      if (upErr) throw upErr
      if (proofPreview) URL.revokeObjectURL(proofPreview)
      setProofPath(path)
      setProofPreview(URL.createObjectURL(blob))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const removeProof = () => {
    if (proofPreview) URL.revokeObjectURL(proofPreview)
    setProofPath(null)
    setProofPreview(null)
  }

  const submitClaim = async () => {
    if (!proofPath) return
    setSubmitting(true)
    setError(null)
    const { error } = await supabase.rpc('submit_payment_claim', {
      p_months: months, p_amount: amount, p_note: note.trim() || null, p_proof_path: proofPath, p_plan: plan,
    })
    setSubmitting(false)
    if (error) return setError(errorMessage(error))
    flash(t('Pago declarado, lo revisamos pronto'))
    removeProof()
    setNote('')
    setAnother(false)
    loadClaims()
    void reloadBusiness()
  }

  // Cortesía: no paga mensualidad; no se le enseñan planes, tarjeta ni pagos
  if (business.comped && !blocked) {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-extrabold">{t('Mensualidad')}</h1>
        <section className="card text-center">
          <p className="text-4xl" aria-hidden>🎁</p>
          <h2 className="mt-2 text-xl font-extrabold">{t('Tienes')}{' '}{planName(status.plan)} {t('gratis')}</h2>
          <p className="mt-2 text-slate-600">
            {t('Es una cortesía de Citora:')}{' '}<b>{t('no tienes que pagar mensualidad')}</b>{t('. Tu app funciona con todo incluido')}{status.plan === 'ultra' ? t(', equipo incluido,') : ''} {t('y sin fecha de vencimiento.')}
          </p>
        </section>
        {progress && progress.bookings > 0 && (
          <div className="grid grid-cols-3 gap-2.5">
            {[
              [String(progress.bookings), progress.bookings === 1 ? 'reserva' : 'reservas'],
              [String(progress.web_total), t('por tu enlace')],
              [money(progress.revenue, business.currency).replace(/\s*[A-Z]{3}$/, ''), t('{currency} en citas hechas', { currency: business.currency })],
            ].map(([v, l]) => (
              <div key={l} className="card p-3.5 text-center">
                <p className="truncate text-2xl font-extrabold tracking-tight">{v}</p>
                <p className="text-xs font-medium text-slate-500">{l}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">{!blocked ? t('Mensualidad') : inReview ? t('Pago en revisión') : t('Activa tu app')}</h1>
        {blocked && inReview && (
          <p className="mt-1 text-slate-600">
            {t('Ya nos llegó tu comprobante: no tienes que hacer nada más ni pagar otra vez. Tu app se activa sola en cuanto lo confirmemos, y mientras tanto no se borra nada.')}
          </p>
        )}
        {blocked && !inReview && (
          <p className="mt-1 text-slate-600">
            {t('Tu prueba o tu mensualidad terminó. Paga la mensualidad para que tus clientes vuelvan a reservar.')}{' '}
            {purgeDay ? <b>{t('Si no pagas, tu app se borra para siempre el')}{' '}{purgeDay}.</b> : t('No se ha borrado nada.')}
          </p>
        )}
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-bold">
            {status.status === 'prueba' && <>{t('Prueba gratis, con todo incluido (plan Equipo)')}</>}
            {status.status === 'activo' && <>{planName(status.plan)} {t('· pagado hasta el')}{' '}{fullDateFromIso(status.paid_until!, business.timezone)}</>}
            {status.status === 'vencido' && (inReview ? <>{t('Pago en revisión')}</> : <>{t('Inhabilitada')}</>)}
          </p>
          {status.status === 'prueba'
            ? <span className="chip bg-brand/10 text-brand">{trialLeft <= 0 ? t('Último día') : t('Quedan {trialLeft} {v}', { trialLeft: trialLeft, v: trialLeft === 1 ? t('día') : t('días') })}</span>
            : status.status === 'vencido' && inReview ? <span className="chip bg-amber-100 text-amber-700">{t('Pendiente')}</span>
            : <StatusBadge status={status.status} />}
        </div>
        {status.status === 'prueba' && (
          <>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${trialUsed}%` }} />
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {t('Termina el')}{' '}{fullDateFromIso(status.trial_ends_at, business.timezone)} {t('a las {time}', { time: timeOf(status.trial_ends_at, business.timezone, true).replace(/\.$/, '') })}{inReview ? '.' : t('. Si no pagas, tu página deja de aceptar reservas, y a los 5 días tu app se borra.')}
            </p>
          </>
        )}
      </section>

      {status.status === 'prueba' && (
        <p className="px-1 text-sm font-semibold text-emerald-700">{t('Si pagas ahora no pierdes los días de prueba: el mes que pagas empieza cuando termine.')}</p>
      )}

      {progress && progress.bookings > 0 && !blocked && (
        <section>
          <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
            {status.status === 'prueba' ? t('En estos {sinceDays} {v}, Citora te trajo', { sinceDays: sinceDays, v: sinceDays === 1 ? t('día') : t('días') }) : t('Desde que usas Citora')}
          </h2>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              [String(progress.bookings), progress.bookings === 1 ? 'reserva' : 'reservas'],
              [String(progress.web_total), t('por tu enlace')],
              [money(progress.revenue, business.currency).replace(/\s*[A-Z]{3}$/, ''), t('{currency} en citas hechas', { currency: business.currency })],
            ].map(([v, l]) => (
              <div key={l} className="card p-3.5 text-center">
                <p className="truncate text-2xl font-extrabold tracking-tight">{v}</p>
                <p className="text-xs font-medium text-slate-500">{l}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="px-1 font-bold">{t('1. Elige tu plan')}</h2>
        <div className={`grid gap-3 ${PAID_PLANS.length === 3 ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {PAID_PLANS.map((k) => {
            const on = plan === k
            return (
              <button
                key={k}
                type="button"
                onClick={() => setPlan(k)}
                aria-pressed={on}
                className={`card text-left transition ${on ? 'border-brand bg-brand/5 ring-2 ring-brand' : 'hover:border-slate-300'}`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-lg font-extrabold">{PLANS[k].name}</span>
                    <span className="block text-sm text-slate-500">{PLANS[k].desc}</span>
                  </span>
                  <span className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-brand bg-brand text-white' : 'border-slate-300'}`} aria-hidden>
                    {on && <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}
                  </span>
                </span>
                <span className="mt-3 block"><span className="text-2xl font-extrabold">{fmt(priceOf(k))}</span><span className="text-sm text-slate-500"> {t('/mes')}</span></span>
                {local(priceOf(k)) && <span className="block text-sm text-slate-500">{t('unos {v} al mes', { v: local(priceOf(k)) })}</span>}
                <span className="mt-2 block text-sm text-slate-600">
                  {k === 'ultra' ? (
                    <>{intl ? t('✓ Todo lo de Pro') : t('✓ Todo lo de Solo')}<br />{t('✓ Tu equipo: cada persona con sus servicios, su horario y su enlace')}</>
                  ) : k === 'inicio' ? (
                    <>{t('✓ Reservas online, agenda, clientes y WhatsApp')}<br /><span className="text-slate-400">{t('✗ Sin galería, cobros, cupones ni equipo')}</span></>
                  ) : intl ? (
                    <>{t('✓ Todo lo de Básico')}<br />{t('✓ Galería, opiniones, cobros y estadísticas, cupones, recordatorios (también por correo), depósito con tarjeta y tu web sin la marca de Citora')}<br /><span className="text-slate-400">{t('✗ Sin equipo (una sola agenda)')}</span></>
                  ) : (
                    <>✓ {includedIn('basico').length} {t('funciones: reservas, agenda, clientes, WhatsApp, cupones…')}<br /><span className="text-slate-400">{t('✗ Sin equipo (una sola agenda)')}</span></>
                  )}
                </span>
              </button>
            )
          })}
        </div>
        {plan !== 'ultra' && (business.slot_capacity || 1) > 1 && (
          <Alert kind="warning">
            {t('Ahora atiendes a {n} clientes a la vez. Con {plan}, solo se puede reservar 1 cliente por turno. Si vuelves a Equipo, recuperas los {n}.', { n: business.slot_capacity, plan: PLANS[plan].short })}
          </Alert>
        )}
        {plan !== 'ultra' && team > 0 && (
          <Alert kind="warning">
            {t('Tienes {people} en tu equipo. Con {plan}, tu equipo deja de verse en tu página y no recibe citas nuevas (todas van a tu agenda). No se borra nada: si vuelves a Equipo, aparece otra vez.', { people: team === 1 ? t('1 persona') : t('{team} personas', { team: team }), plan: PLANS[plan].short })}
          </Alert>
        )}
        {plan === 'inicio' && (
          <Alert kind="warning">
            {t('Con Básico no tendrás galería, opiniones, cobros y estadísticas, cupones, lista de espera, recordatorios ni respaldo. No se borra nada: si pasas a Pro, vuelve todo.')}
          </Alert>
        )}
        <details className="px-1 text-sm text-slate-500">
          <summary className="cursor-pointer font-semibold">{t('Todo lo que incluye')}{' '}{PLANS[plan].name}</summary>
          <ul className="mt-2 grid gap-0.5 sm:grid-cols-2">
            {includedIn(plan).map((m) => <li key={m}>✓ {MODULES[m].name}</li>)}
          </ul>
        </details>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">{t('2. ¿Cuántos meses?')}</h2>
        <div className="flex gap-2">
          {[1, 2, 3, 6].map((m) => (
            <button key={m} onClick={() => setMonths(m)} className={`flex-1 rounded-xl py-2.5 font-semibold ${months === m ? 'bg-brand text-white' : 'bg-white ring-1 ring-slate-300'}`}>
              <span className="block">{m} {m === 1 ? t('mes') : t('meses')}</span>
              {monthsDiscount(m, info) > 0 && (
                <span className={`block text-xs font-bold ${months === m ? 'text-white/85' : 'text-emerald-600'}`}>−{monthsDiscount(m, info)} %</span>
              )}
            </button>
          ))}
        </div>
        <p className="text-lg">
          {t('Total a pagar:')}{' '}<b>{fmt(amount)}</b>
          {discount > 0 && <span className="ml-2 text-sm text-slate-400 line-through">{fmt(fullAmount)}</span>}
        </p>
        {local(amount) && (
          <p className="text-sm text-slate-500">{t('Unos {v} en tu moneda. Se cobra en USD: PayPal te enseña el cambio exacto antes de confirmar.', { v: local(amount) })}</p>
        )}
        {discount > 0 && (
          <p className="text-sm font-semibold text-emerald-700">{t('Ahorras {amount} por pagar {n} meses de una vez.', { amount: fmt(Math.round((fullAmount - amount) * 100) / 100), n: months })}</p>
        )}
        {discount === 0 && Number(info.discount_3m) > 0 && (
          <p className="text-sm text-slate-500">{t('Paga 3 meses o más de una vez y ahorra un {n} %.', { n: info.discount_3m })}</p>
        )}
      </section>

      {intl ? (
        // Versión internacional: pago automático, sin capturas ni esperas
        <section className="card space-y-3">
          <h2 className="font-bold">{t('3. Paga')}{' '}{fmt(amount)}</h2>
          <p className="text-sm text-slate-500">{t('Con PayPal o con tarjeta, sin necesidad de cuenta. Tu app se activa al momento.')}</p>
          {info.paypal_client_id ? (
            <>
              <PayPalPay clientId={info.paypal_client_id} plan={plan} months={months} onPaid={paidOnline} />
              <p className="text-center text-xs text-slate-500">
                {t('Pago único por los meses elegidos: no se renueva solo ni se te vuelve a cobrar. Si es tu primer pago, puedes pedir que te lo devolvamos en los {days} días siguientes.', { days: REFUND_DAYS })}{' '}
                {t('Al pagar aceptas los')}{' '}
                <Link to="/terminos" target="_blank" className="font-semibold underline">{t('Términos de uso')}</Link>{' '}
                {t('y la')}{' '}
                <Link to="/reembolsos" target="_blank" className="font-semibold underline">{t('Política de reembolsos')}</Link>.
                {' '}{t('¿Dudas? Escríbenos a {email}.', { email: SUPPORT_EMAIL })}
              </p>
            </>
          ) : (
            <Alert kind="warning">{t('El pago en línea se activa muy pronto. Si tu prueba termina antes, escríbenos y te ayudamos.')}</Alert>
          )}
        </section>
      ) : (
      <section className="card space-y-3">
        <h2 className="font-bold">{t('3. Transfiere a esta tarjeta')}</h2>
        {info.card_number ? (
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="font-mono text-lg font-bold tracking-wider">{info.card_number}</p>
            {info.card_holder && <p className="text-sm text-slate-600">{info.card_holder}</p>}
            <div className="mt-2 flex gap-2">
              <CopyButton text={info.card_number.replace(/\s/g, '')} label={t('Copiar número')} />
              <CopyButton text={String(amount)} label={t('Copiar importe')} />
            </div>
          </div>
        ) : (
          <Alert kind="warning">{t('Todavía no hay tarjeta configurada. Escribe por WhatsApp para pagar.')}</Alert>
        )}
        {info.card_phone && (
          <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
            <p className="text-sm text-amber-800">{t('Si tu app pide un')}{' '}<b>{t('teléfono para confirmar')}</b> {t('la transferencia, usa este:')}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="font-mono text-lg font-bold tracking-wider">{info.card_phone}</p>
              <CopyButton text={info.card_phone.replace(/\s/g, '')} label={t('Copiar')} />
            </div>
          </div>
        )}
        <p className="text-sm text-slate-500">{t('Por Transfermóvil o EnZona. Haz una captura de pantalla del comprobante.')}</p>
      </section>
      )}

      {!intl && (
      <section className="card space-y-3">
        <h2 className="font-bold">{t('4. Declara tu pago')}</h2>
        <p className="text-sm text-slate-500">{t('Sube la captura')}{' '}{intl ? t('del pago') : t('de la transferencia')}{t('. La revisamos y activamos tu mes en cuanto la confirmemos.')}</p>
        {sentClaim ? (
          <Alert kind="success">
            <b>{t('Pago enviado.')}</b>{' '}{t('Ya nos llegó tu declaración de {money}: la revisamos en menos de 24 horas y te activamos el mes.', { money: money(sentClaim.amount ?? 0, sentClaim.currency || cur) })}
          </Alert>
        ) : (
          <Alert kind="info">{t('Demoramos un máximo de 24 horas en confirmar tu pago.')}</Alert>
        )}
        {/* Ya declarado: el formulario se recoge para no declararlo dos veces sin querer */}
        {sentClaim && !another ? (
          <Button variant="ghost" size="sm" onClick={() => setAnother(true)}>{t('Declarar otro pago')}</Button>
        ) : (<>
        {proofPreview ? (
          <div className="flex items-center gap-3">
            <img src={proofPreview} alt="" className="h-20 w-20 rounded-xl object-cover ring-1 ring-slate-200" />
            <Button variant="ghost" size="sm" onClick={removeProof}>{t('Quitar')}</Button>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>{t('Subir captura')}</Button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) uploadProof(f)
            e.target.value = ''
          }}
        />
        <input className="input" placeholder={intl ? t('Nota (opcional, ej. el nombre o correo de quien pagó)') : t('Nota (opcional, ej. últimos dígitos de la tarjeta)')} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        {proofPath ? (
          <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800 ring-1 ring-amber-200">{t('Último paso: pulsa «Declarar pago» para enviarnos la captura. Si no lo pulsas, no nos llega.')}</p>
        ) : (
          <p className="text-sm text-amber-700">{t('Sube la captura para poder declarar el pago.')}</p>
        )}
        {error && <Alert>{error}</Alert>}
        <Button block size="lg" onClick={submitClaim} loading={submitting} disabled={!proofPath}>{t('Declarar pago de')}{' '}{money(amount, cur)}</Button>
        </>)}
        {/* WhatsApp no declara el pago: se ofrece después de declararlo, o si declararlo falla */}
        {info.admin_whatsapp && (sentClaim || error) && (
          <LinkButton href={waLink(info.admin_whatsapp, message)} variant="ghost" size="sm" newTab>
            <WhatsAppIcon className="h-4 w-4" /> {sentClaim ? t('Avísanos también por WhatsApp (opcional)') : t('¿No puedes declararlo? Escríbenos por WhatsApp')}
          </LinkButton>
        )}
      </section>
      )}

      {loadFailed.lists && <LoadError what={t('tus pagos y declaraciones')} onRetry={loadAll} />}

      {claims.length > 0 && (
        <section className="card">
          <h2 className="font-bold">{t('Tus declaraciones')}</h2>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {claims.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  {fullDateFromIso(c.created_at, business.timezone)} · {c.months} {c.months === 1 ? t('mes') : t('meses')}
                  {c.amount != null && <> · {money(c.amount, c.currency || 'CUP')}</>}
                  {c.status === 'rechazado' && c.admin_note && <span className="block text-xs text-red-600">{c.admin_note}</span>}
                </span>
                <span className={`chip text-xs ${
                  c.status === 'aprobado' ? 'bg-emerald-100 text-emerald-700' : c.status === 'rechazado' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                }`}>
                  {c.status === 'aprobado' ? t('Aprobado') : c.status === 'rechazado' ? t('Rechazado') : t('Pendiente')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {history.length > 0 && (
        <section className="card">
          <h2 className="font-bold">{t('Pagos confirmados')}</h2>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex justify-between py-2">
                <span>{fullDateFromIso(h.created_at, business.timezone)} · {h.months} {h.months === 1 ? t('mes') : t('meses')}</span>
                {h.amount != null && <span className="font-semibold">{money(h.amount, h.currency || 'CUP')}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {blocked && (
        <Button variant="ghost" onClick={() => supabase.auth.signOut()}>{t('Cerrar sesión')}</Button>
      )}
    </div>
  )
}
