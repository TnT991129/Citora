import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Calendar, SlotPicker } from '../../components/Calendar'
import { Alert, Button, Field, PageLoader } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { addDays, cupRate, displayPhone, policyText, duration, money, price, shortDate, time12, weekdayOf, weekStartFor, zonedToIso, dayTitle } from '../../lib/format'
import { hasModule } from '../../lib/plans'
import { keepStaff, MIXED_PEOPLE, ownerInfo, requiredIds, staffDoes, whoAttends, openWeekdays } from '../../lib/staff'
import { discountOn, pricesFor, rangePrices, totalRange, totalWith, withPrices } from '../../lib/staffPrices'
import { track } from '../../lib/analytics'
import { load, rememberBooking, save, savedTokens } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { clientPath } from '../../lib/url'
import NotFound from '../NotFound'
import { hasMainService, ServicePicker } from './ServicePicker'
import { applyOptions, missingOption, optionsFor, type OptionChoice } from '../../lib/serviceOptions'
import { Closed, PublicHeader, usePublicBusiness } from './shared'
import { IS_EN, t } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'
import { WaitlistTelegram, type WaitTelegram } from './WaitlistTelegram'
import { DepositPayPal } from './DepositPayPal'
import { gradientCss } from '../../lib/appearance'

type StepKey = 'servicio' | 'equipo' | 'fecha' | 'datos' | 'confirmar'
const STEP_TITLES: Record<StepKey, string> = {
  servicio: t('Elige el servicio'),
  equipo: t('¿Con quién quieres tu cita?'),
  fecha: t('Elige día y hora'),
  datos: t('Tus datos'),
  confirmar: t('Confirma tu cita'),
}

export default function BookingFlow() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { business } = usePublicBusiness(slug)
  const saved = load<{ name: string; phone: string; email?: string }>('citora:cliente', { name: '', phone: '' })
  // ?s=<id>: viene de tocar un servicio en la web del negocio. Si no, se sigue donde se quedó (recargar la
  // página o volver de otra app no borra lo elegido; ver draftKey)
  const [params] = useSearchParams()
  const draftKey = `citora:reserva:${slug}`
  const [draft] = useState<Draft | null>(() => (params.get('s') || params.get('p') ? null : readDraft(draftKey)))

  const [step, setStep] = useState(params.get('d') ? Math.min(draft?.step ?? 0, 1) : draft?.step ?? 0)
  const [selected, setSelected] = useState<string[]>(() => draft?.selected ?? (params.get('s') ? [params.get('s')!] : []))
  const [choice, setChoice] = useState<OptionChoice>(draft?.choice ?? {})
  // ?d=<día>: viene del aviso de la lista de espera. Se abre en ese día y la hora se elige de nuevo
  const wantedDay = /^\d{4}-\d{2}-\d{2}$/.test(params.get('d') || '') ? params.get('d') : null
  const [date, setDate] = useState<string | null>(wantedDay ?? draft?.date ?? null)
  const [time, setTime] = useState<string | null>(wantedDay ? null : draft?.time ?? null)
  const [name, setName] = useState(saved.name)
  const [phone, setPhone] = useState(saved.phone)
  const [note, setNote] = useState(draft?.note ?? '')
  // Errores de cada campo de "Tus datos", junto al campo (y el foco va al primero que falla)
  const [fieldErr, setFieldErr] = useState<{ name?: string; phone?: string; email?: string }>({})
  const slotsRef = useRef<HTMLDivElement>(null)
  const conditionsRef = useRef<HTMLDetailsElement>(null)
  // Días con hueco (de DayPicker): con un día lleno se ofrece la siguiente hora libre
  const [availDays, setAvailDays] = useState<Map<string, string> | null>(null)
  // Al cambiar de paso, el foco va al título: quien usa lector de pantalla oye en qué paso está
  const titleRef = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    titleRef.current?.focus({ preventScroll: true })
  }, [step])
  // Correo (opcional) para la confirmación y el recordatorio: solo si el negocio los manda
  const askEmail = IS_INT && !!business?.email_reminders
  const needEmail = askEmail && !!business?.email_required
  const [email, setEmail] = useState(saved.email ?? '')
  // Versión internacional con depósito: se paga al reservar con tarjeta o PayPal; sin pagar no hay cita.
  // Al pulsar PayPal se crea la cita guardando el hueco (deposit_hold_until) y se cobra; si el cliente
  // vuelve atrás o se va, el hueco se suelta (y si no, se libera solo a los 20 minutos)
  const payFirst = IS_INT && !!business?.deposit_online && !!business?.deposit_paypal && !!business?.paypal_client_id
  const hold = useRef<{ token: string; paid: boolean } | null>(null)
  const releaseHold = () => {
    const h = hold.current
    hold.current = null
    if (h && !h.paid) void supabase.rpc('release_booking_hold', { p_token: h.token })
  }
  // Si se va de la página sin pagar, el hueco se suelta ya (no hace falta esperar a que caduque)
  useEffect(() => () => {
    const h = hold.current
    if (h && !h.paid) void supabase.rpc('release_booking_hold', { p_token: h.token })
  }, [])
  // ?p=<id>: viene de tocar a una persona del equipo en la web del negocio
  const [staffId, setStaffId] = useState<string | null>(() => draft ? draft.staffId : params.get('p'))
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const services = useMemo(() => business?.services || [], [business])
  // Lo elegido con su precio normal; el de la persona que atiende se calcula más abajo (ver chosen)
  const picked = useMemo(() => applyOptions(services.filter((s) => selected.includes(s.id)), choice), [services, selected, choice])
  // Con "Cualquiera disponible" y precios distintos: quién atendería y cuánto cuesta con esa persona
  const [quote, setQuote] = useState<{ staffId: string | null; total: number } | null>(null)
  const [quoting, setQuoting] = useState(false)
  const minutes = picked.reduce((a, s) => a + s.duration_min, 0)

  // Lo elegido se guarda en esta pestaña mientras dura la reserva
  useEffect(() => {
    writeDraft(draftKey, { step, selected, choice, date, time, staffId, note })
  }, [draftKey, step, selected, choice, date, time, staffId, note])
  // Si lo guardado ya pasó (volvió otro día), se vuelve a elegir día y hora
  useEffect(() => {
    if (business?.today && date && date < business.today) {
      setDate(null)
      setTime(null)
      setStep((s) => Math.min(s, 1))
    }
  }, [business?.today, date])

  useEffect(() => {
    if (business?.accepting) track('visita', { page: 'reservar', slug: business.slug })
  }, [business?.accepting, business?.slug])

  // Si cambian los servicios, el descuento se vuelve a calcular
  useEffect(() => setCoupon(null), [selected, choice])
  // Y quién atendería, si cambia algo de la cita
  useEffect(() => setQuote(null), [selected, choice, date, time, staffId])

  if (business === undefined) return <PageLoader />
  if (business === null) return <NotFound />
  if (!business.accepting) return <Closed business={business} />

  const currency = business.currency!
  const cover = gradientCss(business.appearance)
  const rate = cupRate(business)
  const team = hasModule(business.plan, 'empleados') ? business.staff || [] : []
  const chosenIds = picked.map((s) => s.id)
  // Quién puede atender: alguien del equipo, el dueño (sus servicios) o nadie (son de personas distintas)
  const who = whoAttends(chosenIds, services, team)
  // Solo se puede elegir a quien haga todos los servicios escogidos (si no marcó ninguno, hace todos)
  const eligibleTeam = team.filter((s) => staffDoes(s, requiredIds(chosenIds, services, team)))
  const ownerName = business.owner_name?.trim() || business.name
  const closed = new Set(business.closed_days || [])
  const withTeam = team.length > 0 && who !== 'dueno'
  // Si lo que eligió solo lo hace una persona, la cita es con ella: no hace falta preguntar
  const onlyOne = withTeam && chosenIds.length > 0 && eligibleTeam.length === 1 ? eligibleTeam[0] : null
  // "¿Con quién?" solo cuando pueden atenderle dos personas o más
  const askWho = withTeam && !onlyOne
  const steps: StepKey[] = askWho ? ['servicio', 'equipo', 'fecha', 'datos', 'confirmar'] : ['servicio', 'fecha', 'datos', 'confirmar']
  const cur = steps[Math.min(step, steps.length - 1)]
  const last = steps.length - 1
  // Con servicios del dueño la cita es con él: no se manda ningún profesional
  const person = onlyOne || (withTeam ? team.find((s) => s.id === staffId) || null : null)
  // Los días de quien puede atender: su horario propio puede abrir uno en que el negocio cierra
  const openDays = openWeekdays(business.schedule || [], person ? [person] : withTeam ? eligibleTeam : [])
  const isOpen = (key: string) => openDays.has(weekdayOf(key)) && !closed.has(key)
  // Los precios: los de la persona elegida o, con "Cualquiera disponible", los de quien tocaría a esa hora
  const booker = person || (quote && team.find((s) => s.id === quote.staffId)) || null
  const shownServices = pricesFor(services, withTeam || !chosenIds.length ? team : [], booker)
  const chosen = applyOptions(withTeam && !booker ? rangePrices(services, eligibleTeam).filter((s) => selected.includes(s.id)) : withPrices(services.filter((s) => selected.includes(s.id)), booker?.prices), choice)
  const range = totalRange(services, selected, choice, booker ? [booker] : withTeam ? eligibleTeam : [])
  // No todos cobran lo mismo y aún no se sabe quién atiende: "desde"
  const varies = !quote && range.min !== range.max
  const total = quote ? quote.total : range.min
  const discount = coupon ? (coupon.percent != null || coupon.amount != null ? discountOn(total, coupon) : coupon.discount) : 0
  const toPay = total - discount
  const totalText = `${varies ? `${t('desde')} ` : ''}${price(toPay, currency, rate)}`
  // Lo que falta para seguir, en el propio botón ("Elige un servicio"): se ve antes de tocarlo
  const missing = cur === 'servicio' && picked.length === 0 ? t('Elige un servicio')
    : cur === 'fecha' && !date ? t('Elige un día')
      : cur === 'fecha' && !time ? t('Elige una hora')
        : null
  // Para el resumen: a qué hora termina, con quién y dónde
  const endTime = time ? addMinutes(time, minutes) : null
  // En "¿Con quién?", el precio de cada uno si no todos cobran lo mismo
  const anyRange = totalRange(services, selected, choice, eligibleTeam)
  const pricesDiffer = anyRange.min !== anyRange.max
  const withWhom = team.length > 0 ? (withTeam ? booker?.name || t('Cualquiera disponible') : ownerName) : null
  const mapsUrl = business.appearance?.maps_url
    || (business.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.address)}` : null)

  const go = (n: number) => {
    releaseHold()
    setError(null)
    setStep(n)
    window.scrollTo(0, 0)
  }

  // Si cambia los servicios y el profesional elegido no los hace todos, pasa a "Cualquiera disponible"
  const changeServices = (ids: string[]) => {
    setError(null)
    setSelected(ids)
    const kept = keepStaff(team, staffId, requiredIds(ids, services, team))
    if (kept !== staffId) {
      setStaffId(kept)
      setTime(null)
    }
  }

  const pickStaff = (id: string | null) => {
    if (id !== staffId) setTime(null)
    setStaffId(id)
    go(steps.indexOf('fecha'))
  }

  const next = () => {
    if (cur === 'servicio' && !hasMainService(services, selected)) {
      return setError(chosen.length ? t('Elige también un servicio principal: los complementos se añaden a un servicio.') : t('Elige al menos un servicio.'))
    }
    if (cur === 'servicio' && who === null) return setError(t(MIXED_PEOPLE))
    const noOption = cur === 'servicio' && missingOption(services, selected, choice)
    if (noOption) return setError(t('Elige una opción de «{name}».', { name: noOption.name }))
    if (cur === 'fecha' && (!date || !time)) return setError(t('Elige el día y la hora.'))
    if (cur === 'datos') {
      const err: { name?: string; phone?: string; email?: string } = {}
      if (name.trim().length < 2) err.name = t('Escribe tu nombre.')
      if (phone.replace(/\D/g, '').length < 8) err.phone = t('Escribe tu teléfono (al menos 8 dígitos).')
      if (needEmail && !email.trim()) err.email = t('Escribe tu correo: este negocio te manda por correo la confirmación de tu cita.')
      else if (askEmail && email.trim() && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-zA-Z]{2,}$/.test(email.trim())) {
        err.email = t('Revisa tu correo: parece que no está bien escrito.')
      }
      setFieldErr(err)
      const firstBad = (['name', 'phone', 'email'] as const).find((k) => err[k])
      if (firstBad) {
        document.getElementById(`reserva-${firstBad}`)?.focus()
        return setError(t('Revisa los datos marcados.'))
      }
    }
    go(step + 1)
    // Antes de confirmar tiene que ver el precio exacto
    if (steps[step + 1] === 'confirmar' && varies) void askQuote()
  }

  /** Con "Cualquiera disponible" y precios distintos: pregunta quién atendería a esa hora y su precio */
  const askQuote = async () => {
    setQuoting(true)
    setError(null)
    const { data, error } = await supabase.rpc('quote_booking', {
      p_slug: business.slug, p_service_ids: chosenIds, p_date: date, p_time: time, p_options: optionsFor(selected, choice), p_staff: null,
    })
    setQuoting(false)
    if (error) {
      setError(errorMessage(error))
      if (/TURNO_/.test(error.message)) {
        setTime(null)
        setStep(steps.indexOf('fecha'))
      }
      return
    }
    const q = data as { staff_id: string | null; total: number }
    setQuote({ staffId: q.staff_id, total: Number(q.total) })
  }

  /** Crea la cita y devuelve su token; si falla, pone el aviso (y vuelve al paso que toque) y lanza el error */
  const createBooking = async (): Promise<string> => {
    save('citora:cliente', { name: name.trim(), phone: phone.trim(), email: email.trim() })
    const { data, error } = await supabase.rpc('create_booking', {
      p_slug: business.slug,
      p_service_ids: chosen.map((s) => s.id),
      p_date: date,
      p_time: time,
      p_name: name.trim(),
      p_phone: phone.trim(),
      p_note: note.trim() || null,
      p_code: coupon?.code || null,
      p_staff: booker?.id ?? null,
      p_options: optionsFor(selected, choice),
      ...(askEmail && email.trim() ? { p_email: email.trim() } : {}),
    })
    if (error) {
      const msg = errorMessage(error)
      setError(msg)
      // Por el código del error (el mensaje puede estar en inglés)
      if (/TURNO_/.test(error.message)) {
        setTime(null)
        setStep(steps.indexOf('fecha'))
      }
      if (/CUPON_/.test(error.message)) setCoupon(null)
      throw new Error(msg)
    }
    return data as string
  }

  const done = (token: string) => {
    clearDraft(draftKey)
    track('reserva_hecha', { page: 'reservar', slug: business.slug, once: false })
    rememberBooking({ token, slug: business.slug, starts_at: zonedToIso(date!, time!, business.timezone) })
    navigate(`${clientPath(business.slug, `cita/${token}`)}?nueva=1`, { replace: true })
  }

  const confirm = async () => {
    if (varies) return askQuote()
    setBusy(true)
    setError(null)
    try {
      done(await createBooking())
    } catch {
      /* el aviso ya está puesto */
    } finally {
      setBusy(false)
    }
  }

  // Con depósito al reservar: la cita se crea al pulsar PayPal (una sola vez, aunque reintente el pago)
  const holdToken = async () => {
    if (hold.current) return hold.current.token
    const token = await createBooking()
    hold.current = { token, paid: false }
    return token
  }
  const paidHold = (token: string) => {
    if (hold.current) hold.current.paid = true
    done(token)
  }

  return (
    <div className={`min-h-dvh ${cur === 'confirmar' ? 'pb-40' : 'pb-28'}`}>
      <PublicHeader business={business} back onBack={step > 0 ? () => go(step - 1) : undefined} />
      <main className="mx-auto max-w-xl px-4 py-5">
        <div className="mb-4 flex items-center gap-1.5">
          {steps.map((k, i) => (
            <div key={k} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-slate-200'}`} />
          ))}
          <span className="ml-1.5 shrink-0 text-sm font-semibold tabular-nums text-slate-600">{steps.indexOf(cur) + 1}/{steps.length}</span>
        </div>
        {/* La portada del salón en el primer paso: se sigue viendo dónde se reserva */}
        {cur === 'servicio' && (business.cover_url || cover) && (
          <div className="mb-4 h-24 overflow-hidden rounded-2xl bg-slate-100" style={business.cover_url ? undefined : { background: cover! }} aria-hidden>
            {business.cover_url && <img src={business.cover_url} alt="" className="h-full w-full object-cover" />}
          </div>
        )}
        <h1 ref={titleRef} tabIndex={-1} className="text-2xl font-extrabold tracking-tight" aria-describedby="paso-actual">{STEP_TITLES[cur]}</h1>
        <span id="paso-actual" className="sr-only">{t('Paso {a} de {b}', { a: steps.indexOf(cur) + 1, b: steps.length })}</span>

        {cur === 'servicio' && (
          <div className="mt-4 space-y-4">
            <ServicePicker services={shownServices} selected={selected} onChange={changeServices} choice={choice} onChoice={setChoice} currency={currency} rate={rate} team={team} owner={ownerInfo(business)} kind={business.business_type} />
            {hasModule(business.plan, 'descuentos') && chosen.length > 0 && (
              <CouponBox slug={business.slug} serviceIds={selected} options={optionsFor(selected, choice)} applied={coupon} onApplied={setCoupon} />
            )}
          </div>
        )}

        {cur === 'equipo' && (
          <div className="mt-4 space-y-2.5">
            <p className="text-sm text-slate-500">{t('Elige a la persona que prefieras o deja que te atienda quien esté libre.')}</p>
            <StaffCard
              name={t('Cualquiera disponible')}
              hint={t('Te atiende quien esté libre a la hora que elijas. Así verás más horas.')}
              icon="any"
              price={pricesDiffer ? `${t('desde')} ${price(anyRange.min, currency, rate)}` : undefined}
              selected={staffId === null}
              onClick={() => pickStaff(null)}
            />
            {eligibleTeam.map((s) => (
              <StaffCard key={s.id} name={s.name} photo={s.photo_url} hint={t('Ver sus horas libres')} price={pricesDiffer ? price(totalWith(services, selected, choice, s), currency, rate) : undefined} selected={staffId === s.id} onClick={() => pickStaff(s.id)} />
            ))}
            {eligibleTeam.length < team.length && (
              <p className="text-xs text-slate-400">{t('Algunas personas del equipo no hacen los servicios que elegiste.')}</p>
            )}
          </div>
        )}

        {cur === 'fecha' && (
          <div className="mt-4 space-y-5">
            {/* Lo elegido, a la vista: de la duración dependen las horas que salen */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2 ring-1 ring-slate-200">
              <p className="min-w-0 text-sm text-slate-700">
                <span className="font-semibold text-slate-900">{chosen.map((s) => s.name).join(' + ')}</span>
                {minutes > 0 && <span> · {duration(minutes)}</span>}
              </p>
              <EditButton onClick={() => go(steps.indexOf('servicio'))} label={t('Cambiar servicios')} />
            </div>
            {team.length > 0 && (
              <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                <Initial name={withTeam ? person?.name || '?' : ownerName} any={withTeam && !person} />
                <p className="min-w-0 flex-1 text-sm">
                  <span className="block text-slate-500">{t('Tu cita con')}</span>
                  <span className="block truncate font-bold">{withTeam ? person?.name || t('Cualquiera disponible') : ownerName}</span>
                </p>
                {askWho && <button onClick={() => go(steps.indexOf('equipo'))} className="text-sm font-semibold text-brand">{t('Cambiar')}</button>}
              </div>
            )}
            <DayPicker
              slug={business.slug}
              today={business.today!}
              maxDays={business.max_days_ahead!}
              isOpen={isOpen}
              minutes={minutes}
              staff={person?.id ?? null}
              serviceIds={chosenIds}
              weekStart={weekStartFor(business.timezone)}
              onAvailable={setAvailDays}
              time={time}
              fullTappable={hasModule(business.plan, 'espera')}
              value={date}
              onChange={(d, slot) => {
                setDate(d)
                setTime(slot ?? null)
                setError(null)
                // Las horas quedan debajo del calendario: se baja hasta ellas para que se vean
                requestAnimationFrame(() => slotsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
              }}
            />
            {date && (
              <div ref={slotsRef} className="scroll-mt-20">
                <h2 className="mb-2 font-semibold">{dayTitle(date)}</h2>
                <SlotPicker
                  slug={business.slug}
                  date={date}
                  duration={minutes}
                  value={time}
                  onChange={setTime}
                  staff={person?.id ?? null}
                  serviceIds={chosenIds}
                  whenFull={(() => {
                    // Día lleno: la siguiente hora libre a un toque (y, si hay, la lista de espera)
                    const next = availDays ? [...availDays.entries()].filter(([d]) => d > date).sort(([a], [b]) => a.localeCompare(b))[0] : null
                    return (
                      <>
                        {next && (
                          <Button block variant="secondary" onClick={() => { setDate(next[0]); setTime(next[1]); setError(null) }}>
                            {t('Siguiente hora libre')}: {shortDate(next[0])} · {time12(next[1])}
                          </Button>
                        )}
                        {hasModule(business.plan, 'espera') && <WaitlistForm slug={business.slug} date={date} name={name} phone={phone} duration={minutes} services={chosenIds} staff={person?.id ?? null} />}
                      </>
                    )
                  })()}
                />
              </div>
            )}
          </div>
        )}

        {cur === 'datos' && (
          <div className="mt-4 space-y-4">
            <Field label={t('Tu nombre')} error={fieldErr.name}>
              <input id="reserva-name" className="input" autoComplete="name" value={name} maxLength={80} aria-invalid={!!fieldErr.name}
                onChange={(e) => { setName(e.target.value); setFieldErr((f) => ({ ...f, name: undefined })) }} />
            </Field>
            <Field label={IS_INT ? t('Tu teléfono (WhatsApp o SMS)') : t('Tu teléfono (WhatsApp)')} hint={IS_INT ? t('Con el código de tu país (+1 en EE. UU. y Canadá). El negocio te escribirá aquí si hace falta.') : t('El negocio te escribirá aquí si hace falta.')} error={fieldErr.phone}>
              <input id="reserva-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={phone} aria-invalid={!!fieldErr.phone}
                onChange={(e) => { setPhone(e.target.value); setFieldErr((f) => ({ ...f, phone: undefined })) }} placeholder={IS_INT ? '+1 305 555 1234' : '53 5555 5555'} />
            </Field>
            {askEmail && (
              <Field label={needEmail ? t('Tu correo') : t('Tu correo (opcional)')} hint={t('Te mandamos la confirmación y un recordatorio el día antes.')} error={fieldErr.email}>
                <input id="reserva-email" className="input" type="email" inputMode="email" autoComplete="email" value={email} maxLength={120} aria-invalid={!!fieldErr.email}
                  onChange={(e) => { setEmail(e.target.value); setFieldErr((f) => ({ ...f, email: undefined })) }} placeholder="name@email.com" />
              </Field>
            )}
            <Field label={t('Nota para el negocio (opcional)')}>
              <textarea className="input min-h-[90px]" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Algo que debamos saber')} />
            </Field>
          </div>
        )}

        {cur === 'confirmar' && (
          <div className="mt-4 space-y-4">
            {/* La cita primero: qué, cuándo, con quién y dónde. Es lo que el cliente quiere comprobar */}
            <section className="card" aria-label={t('Tu cita')}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xl font-extrabold tracking-tight text-slate-900">{dayTitle(date!)}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-slate-700">
                    {time12(time!)}{endTime ? ` – ${time12(endTime)}` : ''}
                  </p>
                </div>
                <EditButton onClick={() => go(steps.indexOf('fecha'))} label={t('Cambiar día y hora')} />
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                {/* "Cambiar" junto a los servicios: es lo que cambia (y no junto al pago o la duración) */}
                <div className="-mt-1 mb-1 flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-slate-600">{chosen.length === 1 ? t('Servicio') : t('Servicios')}</h2>
                  <EditButton onClick={() => go(steps.indexOf('servicio'))} label={t('Cambiar servicios')} />
                </div>
                <ul className="space-y-1.5">
                    {chosen.map((s) => (
                      <li key={s.id} className="flex justify-between gap-3 text-slate-800">
                        <span className="min-w-0 break-words">{s.is_extra ? '+ ' : ''}{s.name}</span>
                        <span className="shrink-0 text-right tabular-nums">{price(s.price, currency, rate)}</span>
                      </li>
                    ))}
                    {coupon && (
                      <li className="flex justify-between gap-3 font-medium text-emerald-700">
                        <span className="min-w-0 break-words">{t('Descuento')} ({coupon.code})</span>
                        <span className="shrink-0 text-right tabular-nums">-{money(discount, currency)}</span>
                      </li>
                    )}
                </ul>
                <div className="mt-3 flex justify-between gap-3 border-t border-slate-100 pt-3 text-lg font-bold">
                  <span className="shrink-0">{t('Total')}</span>
                  <span className="min-w-0 text-right tabular-nums">{totalText}</span>
                </div>
                {quote && booker && (
                  <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{t('A esa hora te atiende {name}. Este es su precio.', { name: booker.name })}</p>
                )}
                {varies && (
                  <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{quoting ? t('Buscando quién te atiende y su precio…') : t('El precio depende de quién te atienda.')}</p>
                )}
                <p className="mt-1 text-sm text-slate-600">
                  {toPay <= 0 && !varies
                    ? t('Sin coste. Duración aproximada: {d}.', { d: duration(minutes) })
                    : payFirst
                      ? t('El resto se paga en el negocio. Duración aproximada: {d}.', { d: duration(minutes) })
                      : t('Se paga en el negocio. Duración aproximada: {d}.', { d: duration(minutes) })}
                </p>
              </div>

              {(withWhom || business.address) && (
                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 text-sm text-slate-700">
                  {withWhom && (
                    <p className="flex items-center gap-2.5">
                      <PersonIcon />
                      <span>{t('Con {name}', { name: withWhom })}</span>
                    </p>
                  )}
                  {business.address && (
                    <p className="flex items-start gap-2.5">
                      <PinIcon />
                      <span className="min-w-0">
                        <span className="block break-words">{business.address}</span>
                        {mapsUrl && (
                          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-block py-1 font-semibold text-slate-900 underline underline-offset-4">
                            {t('Cómo llegar')}
                          </a>
                        )}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Los datos del cliente, aparte: se comprueban rápido y se cambian en su paso */}
            <section className="card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <h2 className="font-bold text-slate-900">{t('Tus datos')}</h2>
                  <p className="break-words text-slate-700">{name}</p>
                  <p className="tabular-nums text-slate-700">{displayPhone(phone)}</p>
                  {askEmail && email.trim() && <p className="break-all text-slate-700">{email.trim()}</p>}
                  {note.trim() && <p className="break-words text-sm text-slate-600">{t('Nota:')} {note.trim()}</p>}
                </div>
                <EditButton onClick={() => go(steps.indexOf('datos'))} label={t('Cambiar tus datos')} />
              </div>
            </section>

            {business.deposit_enabled && (
              <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
                <p className="font-bold">
                  {business.deposit_amount
                    ? t('Este negocio pide un depósito de {amount} para asegurar la cita.', { amount: money(business.deposit_amount, currency) })
                    : t('Este negocio pide un depósito para asegurar la cita.')}
                </p>
                {business.deposit_instructions && <p className="mt-1 whitespace-pre-line">{business.deposit_instructions}</p>}
                <p className="mt-1 font-semibold">
                  {payFirst
                    ? t('Para reservar, págalo ahora con tarjeta o PayPal: va directo al negocio. Sin el pago, la cita no se guarda.')
                    : t('Después de reservar, sube la captura del pago desde la página de tu cita.')}
                </p>
              </div>
            )}
            {/* Qué pasa después: la duda de todo el que reserva por primera vez */}
            {/* Informativo, no de éxito: la cita aún no está hecha (el verde queda para cuando lo esté) */}
            <section className="rounded-2xl bg-white p-4 text-sm text-slate-700 ring-1 ring-slate-200">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <InfoIcon />
                {t('Después de confirmar')}
              </h2>
              <ul className="mt-2 space-y-1.5 pl-7">
                {askEmail && email.trim() && (
                  <li>{t('Te mandamos la confirmación a {email} y un recordatorio el día antes.', { email: email.trim() })}</li>
                )}
                <li>{t('Tendrás un enlace para ver, cambiar o cancelar tu cita. No necesitas cuenta ni contraseña.')}</li>
                <li>{t('Puedes cancelar hasta {c} h antes y cambiarla hasta {r} h antes.', { c: business.cancel_notice_hours, r: business.reschedule_notice_hours })}</li>
              </ul>
            </section>

            {business.policies && (
              <details ref={conditionsRef} id="condiciones" className="group scroll-mt-20 rounded-2xl bg-white ring-1 ring-slate-200">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
                  {t('Ver las condiciones del negocio')}
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate-500 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
                </summary>
                <p className="whitespace-pre-line border-t border-slate-100 px-4 py-3 text-sm text-slate-700">{policyText(business.policies)}</p>
              </details>
            )}
            {payFirst && !varies && (
              <DepositPayPal
                getToken={holdToken}
                clientId={business.paypal_client_id!}
                currency={currency}
                payee={business.deposit_paypal!}
                onPaid={paidHold}
                onFail={(e) => {
                  // Se pasó el tiempo de pagar: el próximo intento vuelve a guardar el hueco (si sigue libre)
                  if (e.message === 'RESERVA_CADUCADA') {
                    hold.current = null
                    setError(errorMessage(e))
                  }
                }}
              />
            )}
          </div>
        )}

      </main>

      {/* Ordenador ancho: el resumen de lo elegido, fijo a la derecha del formulario (hay sitio de sobra) */}
      {chosen.length > 0 && cur !== 'confirmar' && (
        <aside className="fixed left-[calc(50%+18rem+2rem)] top-24 hidden w-72 xl:block" aria-label={t('Tu cita')}>
          <div className="card space-y-3 text-sm">
            <p className="font-bold text-slate-900">{t('Tu cita')}</p>
            <ul className="space-y-1.5">
              {chosen.map((s) => (
                <li key={s.id} className="flex justify-between gap-3 text-slate-700">
                  <span className="min-w-0 break-words">{s.is_extra ? '+ ' : ''}{s.name}</span>
                  <span className="shrink-0 tabular-nums">{price(s.price, currency, rate)}</span>
                </li>
              ))}
            </ul>
            <p className="text-slate-600">{duration(minutes)}{withWhom ? ` · ${t('Con {name}', { name: withWhom })}` : ''}</p>
            {date && <p className="font-semibold text-slate-900">{dayTitle(date)}{time ? ` · ${time12(time)}` : ''}</p>}
            <div className="flex justify-between gap-3 border-t border-slate-100 pt-3 font-bold text-slate-900">
              <span>{t('Total')}</span>
              <span className="tabular-nums">{totalText}</span>
            </div>
          </div>
        </aside>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 [transform:translateZ(0)] backdrop-blur safe-bottom">
        {/* Los avisos, junto al botón: así se ven aunque la lista sea larga */}
        {error && <div className="ui-fade mx-auto mb-2 max-w-xl"><Alert>{error}</Alert></div>}
        {cur === 'confirmar' && (
          <p className="mx-auto mb-2 max-w-xl text-center text-xs text-slate-600">
            {payFirst ? t('Al pagar el depósito aceptas') : t('Al confirmar aceptas')}{' '}
            {business.policies ? (
              <button
                type="button"
                className="font-semibold text-slate-800 underline underline-offset-2"
                onClick={() => {
                  const d = conditionsRef.current
                  if (!d) return
                  d.open = true
                  d.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                {t('las condiciones del negocio')}
              </button>
            ) : t('las condiciones del negocio')}.
          </p>
        )}
        <div className="mx-auto flex max-w-xl items-center gap-3">
          {step > 0 && <Button variant="secondary" onClick={() => go(step - 1)} disabled={busy}>{t('Atrás')}</Button>}
          {step < last ? (
            <Button block size="lg" onClick={next} variant={missing ? 'secondary' : 'primary'}>
              {missing || (cur === 'servicio' ? `${t('Continuar')} · ${totalText}`
                : cur === 'fecha' && date && time ? `${t('Continuar')} · ${shortDate(date)}, ${time12(time)}` : t('Continuar'))}
            </Button>
          ) : payFirst && !varies ? (
            <p className="flex-1 text-center text-sm font-semibold text-slate-600">{t('Paga el depósito arriba para confirmar tu reserva.')}</p>
          ) : (
            <Button block size="lg" onClick={confirm} loading={busy || quoting}>{varies ? t('Ver el precio exacto') : t('Confirmar reserva')}</Button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Inicial de la persona en un círculo (o un icono de grupo para "cualquiera") */
function Initial({ name, any }: { name: string; any?: boolean }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand/10 text-lg font-extrabold text-brand">
      {any ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8" />
        </svg>
      ) : (
        name.trim().charAt(0).toUpperCase() || '·'
      )}
    </span>
  )
}

function StaffCard({ name, hint, icon, photo, price, selected, onClick }: { name: string; hint: string; /** Solo si no todos cobran lo mismo */ price?: string; icon?: 'any'; photo?: string | null; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`card flex w-full items-center gap-3 text-left transition hover:ring-2 hover:ring-brand ${selected ? 'ring-2 ring-brand' : ''}`}>
      {photo ? <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" /> : <Initial name={name} any={icon === 'any'} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 font-bold">{name}</span>
          {price && <span className="shrink-0 font-bold tabular-nums text-slate-900">{price}</span>}
        </span>
        <span className="block text-sm text-slate-500">{hint}</span>
      </span>
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
    </button>
  )
}

type Coupon = { code: string; percent: number | null; amount?: number | null; discount: number }

/** Lo elegido en la reserva, guardado en la pestaña (sessionStorage) por si recarga o cambia de app */
interface Draft {
  step: number
  selected: string[]
  choice: OptionChoice
  date: string | null
  time: string | null
  staffId: string | null
  note: string
}

function readDraft(key: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(key)
    const d = raw ? (JSON.parse(raw) as Draft) : null
    return d && Array.isArray(d.selected) ? d : null
  } catch {
    return null
  }
}

function writeDraft(key: string, d: Draft): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(d))
  } catch {
    /* sin almacenamiento (modo privado): no pasa nada, solo no se recuerda */
  }
}

function clearDraft(key: string): void {
  try {
    sessionStorage.removeItem(key)
  } catch {
    /* igual que arriba */
  }
}

/** Calendario con los días llenos marcados y el atajo "Primera hora libre" (ver get_available_days) */
function DayPicker({ slug, today, maxDays, isOpen, minutes, staff, serviceIds, value, onChange, weekStart, onAvailable, time, fullTappable }: {
  slug: string
  today: string
  maxDays: number
  isOpen: (key: string) => boolean
  minutes: number
  staff: string | null
  serviceIds: string[]
  value: string | null
  onChange: (day: string, slot?: string) => void
  weekStart: 0 | 1
  /** Días con hueco, para ofrecer la siguiente hora libre cuando un día está lleno */
  onAvailable?: (m: Map<string, string> | null) => void
  /** Hora elegida (para marcar el atajo como elegido) */
  time?: string | null
  /** Se pueden tocar los días llenos (solo si hay lista de espera) */
  fullTappable?: boolean
}) {
  const [available, setAvailable] = useState<Map<string, string> | null>(null)
  const report = useRef(onAvailable)
  report.current = onAvailable
  useEffect(() => report.current?.(available), [available])
  const ids = serviceIds.join(',')

  useEffect(() => {
    let alive = true
    setAvailable(null)
    supabase
      .rpc('get_available_days', {
        p_slug: slug, p_from: today, p_to: addDays(today, Math.min(maxDays, 62)), p_duration: minutes,
        p_staff: staff, p_service_ids: ids ? ids.split(',') : null,
      })
      .then(({ data, error }) => {
        // Si falla, el calendario funciona igual que antes (sin marcar los llenos)
        if (!alive || error) return
        setAvailable(new Map(((data as { day: string; first_slot: string }[]) || []).map((r) => [r.day, r.first_slot])))
      })
    return () => {
      alive = false
    }
  }, [slug, today, maxDays, minutes, staff, ids])

  const first = available && available.size > 0 ? [...available.entries()].sort(([a], [b]) => a.localeCompare(b))[0] : null

  return (
    <div className="space-y-3">
      {first && (() => {
        // Se queda en su sitio al usarlo (marcado como elegido): la página no salta
        const picked = value === first[0] && time === first[1]
        return (
          <button
            type="button"
            onClick={() => onChange(first[0], first[1])}
            aria-pressed={picked}
            className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition ${picked ? 'bg-brand/5 ring-2 ring-brand' : 'bg-white ring-slate-200 hover:ring-brand'}`}
          >
            <span className="min-w-0">
              <span className="block text-sm text-slate-600">{t('Primera hora libre')}</span>
              <span className="block font-bold text-slate-900">{shortDate(first[0])} · {time12(first[1])}</span>
            </span>
            {picked ? (
              <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>
                {t('Elegida')}
              </span>
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
            )}
          </button>
        )
      })()}
      {available && available.size === 0 && (
        <Alert kind="warning">{t('No quedan horas libres en los próximos días. Escribe al negocio por WhatsApp.')}</Alert>
      )}
      <div className="card">
        <Calendar today={today} maxDays={maxDays} isOpen={isOpen} value={value} onChange={(d) => onChange(d)} available={maxDays <= 62 ? available : null} weekStart={weekStart} fullTappable={fullTappable} />
      </div>
    </div>
  )
}

/** "16:30" + 45 min → "17:15" (para mostrar a qué hora termina la cita) */
function addMinutes(hhmm: string, min: number): string {
  const [h, m] = hhmm.split(':').map(Number)
  const total = (h * 60 + m + min) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** "Cambiar" en el resumen: vuelve al paso de eso. Zona táctil de 44 px aunque el texto sea pequeño */
function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="-mr-2 -mt-1 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-900">
      {t('Cambiar')}
    </button>
  )
}

const iconProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const PersonIcon = () => <svg {...iconProps} className="h-5 w-5 shrink-0 text-slate-500"><path d="M20 21a8 8 0 00-16 0M12 13a5 5 0 100-10 5 5 0 000 10z" /></svg>
const PinIcon = () => <svg {...iconProps} className="mt-0.5 h-5 w-5 shrink-0 text-slate-500"><path d="M12 21s-7-6.1-7-11.5a7 7 0 1114 0C19 14.9 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
const InfoIcon = () => <svg {...iconProps} className="h-5 w-5 shrink-0 text-slate-500"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>


function CouponBox({ slug, serviceIds, options, applied, onApplied }: {
  slug: string
  serviceIds: string[]
  options: OptionChoice | undefined
  applied: { code: string } | null
  onApplied: (c: Coupon | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (applied) {
    return (
      <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200">
        <span>{t('Código')} <b>{applied.code}</b> {t('aplicado')}</span>
        <button onClick={() => onApplied(null)} className="font-semibold underline">{t('Quitar')}</button>
      </div>
    )
  }
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-11 items-center px-1 text-sm font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-900"
      >
        {t('¿Tienes un código de descuento?')}
      </button>
    )
  }

  const apply = async () => {
    if (!code.trim()) return
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('check_discount', { p_slug: slug, p_code: code.trim(), p_service_ids: serviceIds, p_options: options })
    setBusy(false)
    if (error) return setError(errorMessage(error))
    const d = data as Coupon
    onApplied({ code: d.code, percent: d.percent, amount: d.amount, discount: Number(d.discount) })
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          className="input uppercase"
          placeholder={t('CÓDIGO')}
          value={code}
          maxLength={20}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && apply()}
          aria-label={t('Código de descuento')}
        />
        <Button variant="secondary" onClick={apply} loading={busy}>{t('Aplicar')}</Button>
        <button
          type="button"
          onClick={() => { setOpen(false); setCode('') }}
          className="flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-full text-slate-500 hover:bg-slate-100"
          aria-label={t('Cerrar')}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
    </div>
  )
}

function WaitlistForm({ slug, date, name: initialName, phone: initialPhone, duration, services, staff }: {
  slug: string; date: string; name: string; phone: string; duration: number; services: string[]; staff: string | null
}) {
  const [name, setName] = useState(initialName)
  const [phone, setPhone] = useState(initialPhone)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [telegram, setTelegram] = useState<WaitTelegram | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDone(false)
    setTelegram(null)
  }, [date])

  if (done) {
    return (
      <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">
        <b>{t('¡Te apuntamos!')}</b> {t('Si se libera un hueco el {day}, el negocio te escribirá por WhatsApp.', { day: IS_EN ? dayTitle(date) : dayTitle(date).toLowerCase() })}
        {telegram && <WaitlistTelegram state={telegram} onChange={setTelegram} />}
      </div>
    )
  }

  const join = async () => {
    if (name.trim().length < 2) return setError(t('Escribe tu nombre.'))
    if (phone.replace(/\D/g, '').length < 8) return setError(t('Escribe tu teléfono (al menos 8 dígitos).'))
    setBusy(true)
    setError(null)
    // (sin perder el correo que dejó en otra reserva)
    save('citora:cliente', { ...load<{ email?: string }>('citora:cliente', {}), name: name.trim(), phone: phone.trim() })
    const who = { p_slug: slug, p_date: date, p_name: name.trim(), p_phone: phone.trim(), p_note: note.trim() || null }
    // Con aviso por Telegram (supabase/telegram-espera.sql). Si la base aún no lo tiene, la de siempre
    const first = await supabase.rpc('waitlist_join', { ...who, p_duration: duration, p_services: services, p_staff: staff, p_known: savedTokens() })
    const { error } = first.error?.code === 'PGRST202' ? await supabase.rpc('join_waitlist', who) : first
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setTelegram(first.error ? null : (first.data as WaitTelegram | null))
    setDone(true)
  }

  return (
    <div className="card space-y-3">
      <div>
        <h3 className="font-bold">{t('Apúntate a la lista de espera')}</h3>
        <p className="text-sm text-slate-600">{IS_INT ? t('Si alguien cancela, el negocio te avisa por WhatsApp o SMS.') : t('Si alguien cancela, el negocio te avisa por WhatsApp.')}</p>
      </div>
      <Field label={t('Tu nombre')}>
        <input className="input" autoComplete="name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={IS_INT ? t('Tu teléfono (WhatsApp o SMS)') : t('Tu teléfono (WhatsApp)')}>
        <input className="input" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={IS_INT ? '+1 305 555 1234' : '53 5555 5555'} />
      </Field>
      <Field label={t('Horario que te viene bien (opcional)')}>
        <input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <Button block variant="secondary" onClick={join} loading={busy}>{t('Avisarme si se libera un hueco')}</Button>
    </div>
  )
}
