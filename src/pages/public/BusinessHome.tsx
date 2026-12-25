import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { InstallReminder } from '../../components/InstallReminder'
import { Tour, useTour } from '../../components/Tour'
import { LinkButton, Modal, PageLoader, StatusBadge, WhatsAppIcon } from '../../components/ui'
import { cupRate, dateKey, duration, money, policyText, price, timeOf, WEEKDAYS, WEEKDAYS_SHORT, weekdayOf, dayTitle } from '../../lib/format'
import { hasOptions } from '../../lib/serviceOptions'
import { savedBookings, type SavedBooking } from '../../lib/storage'
import { waLink } from '../../lib/whatsapp'
import { supabase } from '../../lib/supabase'
import { clientPath } from '../../lib/url'
import type { GalleryPhoto, PublicBooking, PublicBusiness, PublicReview, PublicService, PublicStaff } from '../../lib/types'
import NotFound from '../NotFound'
import { isChristmas, shows } from '../../lib/appearance'
import { Holly, Snow } from '../../components/ChristmasDecor'
import { track } from '../../lib/analytics'
import { hasModule } from '../../lib/plans'
import { Announcement, BusinessHero, Centered, Closed, PoweredBy, Stars, usePublicBusiness } from './shared'
import { serverNow } from '../../lib/clockSkew'
import { groupServices, ownerInfo, staffDoes } from '../../lib/staff'
import { rangePrices, withPrices, type WithFrom } from '../../lib/staffPrices'
import { GroupJump, GroupTitle } from './ServicePicker'
import { IS_EN, t, tn } from '../../lib/i18n'

const WEEK = [1, 2, 3, 4, 5, 6, 0]

export default function BusinessHome() {
  const { slug } = useParams()
  const { business, error } = usePublicBusiness(slug)
  // La guía no se abre sola: quien llega desde Instagram tiene que ver el negocio, no un tutorial
  const tour = useTour('client', { auto: false })
  // Servicio abierto en el panel de detalle (fotos y descripción)
  const [shown, setShown] = useState<WithFrom<PublicService> | null>(null)
  // La barra de "Reservar" de abajo solo aparece cuando el botón de la portada ya no se ve (así no hay
  // dos botones iguales a la vez)
  const heroBook = useRef<HTMLAnchorElement>(null)
  const [heroVisible, setHeroVisible] = useState(true)
  useEffect(() => {
    const el = heroBook.current
    if (!el || typeof IntersectionObserver === 'undefined') return setHeroVisible(false)
    const io = new IntersectionObserver(([e]) => setHeroVisible(e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [business?.slug])

  useEffect(() => {
    if (business?.accepting) track('visita', { page: 'negocio', slug: business.slug })
  }, [business?.accepting, business?.slug])

  if (error) return <Centered><p className="text-slate-600">{error}</p></Centered>
  if (business === undefined) return <PageLoader />
  if (business === null) return <NotFound />
  if (!business.accepting) return <Closed business={business} />

  const tz = business.timezone!
  const currency = business.currency!
  const team = hasModule(business.plan, 'empleados') ? business.staff || [] : []
  // Si alguien del equipo cobra distinto, se enseña el precio más barato con «desde»
  const services = rangePrices(business.services || [], team)
  const main = services.filter((s) => !s.is_extra)
  const extras = services.filter((s) => s.is_extra)
  const openDays = (business.schedule || []).filter((d) => d.is_open).map((d) => d.weekday)
  const minPrice = main.length ? Math.min(...main.map((s) => Number(s.price))) : 0
  const rate = cupRate(business)
  // Con equipo, los servicios de cada profesional salen bajo su especialidad
  const groups = groupServices(main, team, ownerInfo(business))
  const look = business.appearance || {}
  const christmas = look.decor === 'navidad' && isChristmas()
  const showPrices = shows(look, 'show_prices')
  const showDurations = shows(look, 'show_durations')
  const showReviews = shows(look, 'show_reviews')
  const showHours = shows(look, 'show_hours') && openDays.length > 0
  const today = business.today
  const todayOpen = today ? openDays.includes(weekdayOf(today)) && !(business.closed_days || []).includes(today) : false
  const rating = showReviews && business.rating && business.rating.count > 0 ? business.rating : null
  const book = (serviceId?: string) => clientPath(business.slug, serviceId ? `reservar?s=${serviceId}` : 'reservar')
  const wa = business.whatsapp ? waLink(business.whatsapp, t('Hola, tengo una pregunta sobre {name}.', { name: business.name })) : null
  const bookLabel = look.book_label || t('Reservar cita')
  // "Desde $0" no dice nada (y choca con los servicios que dicen "Gratis"): solo con precio
  const from = main.length > 0 && showPrices && minPrice > 0 ? money(minPrice, currency) : null
  const mapsUrl = look.maps_url || (business.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.address)}` : null)

  return (
    <div className={`min-h-dvh pb-28 lg:pb-12 ${christmas ? 'xmas' : ''}`}>
      {christmas && <Snow page />}
      <BusinessHero
        business={business}
        rating={rating}
        status={today && showHours ? { open: todayOpen, label: todayOpen ? t('Abierto hoy') : t('Hoy cerrado') } : null}
        actions={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {main.length > 0 && (
              <Link ref={heroBook} to={book()} className="inline-flex items-center gap-2 rounded-btn bg-[#fff] px-5 py-3 font-bold text-[#0f172a] shadow-lg shadow-black/10 transition active:scale-[0.98]">
                <Ico name="calendar" /> {bookLabel}
              </Link>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={t('Escribir por WhatsApp')} title="WhatsApp" className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-black/25 text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-black/35">
                <WhatsAppIcon className="h-5 w-5" />
              </a>
            )}
            {look.maps_url && (
              <a href={look.maps_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-btn bg-black/25 px-4 py-3 font-semibold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-black/35">
                <Ico name="pin" /> {t('Cómo llegar')}
              </a>
            )}
          </div>
        }
      />

      {/* En ordenador: contenido a la izquierda y la tarjeta de reserva fija a la derecha */}
      <div className="relative mx-auto -mt-10 max-w-xl px-4 lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
      <main className="space-y-6">
        <Highlights
          rating={rating}
          from={from}
          days={showHours ? daysSummary(openDays) : null}
          count={main.length}
          christmas={christmas}
        />

        <Announcement text={look.announcement} christmas={christmas} />
        <MyBookings slug={business.slug} tz={tz} />

        <section>
          <SectionTitle title={t('Servicios')} />
          {main.length === 0 ? (
            <div className="card text-slate-500">{t('Pronto publicaremos nuestros servicios.')}</div>
          ) : (
            <div className="space-y-3">
              <GroupJump groups={groups} />
              {groups.map((g, i) => (
                <div key={g.key} id={`grupo-${g.key}`} className="scroll-mt-20 space-y-2">
                  {g.title && <GroupTitle group={g} />}
                  <div className="relative">
                  {christmas && i === 0 && <Holly side="right" />}
                  <div className="card divide-y divide-slate-100 overflow-hidden p-0 sm:p-0">
                    {g.services.map((s) => (
                      <ServiceCard key={s.id} s={s} onOpen={() => setShown(s)} price={showPrices ? `${hasOptions(s) || s.price_from ? t('desde') + ' ' : ''}${price(s.price, currency, rate)}` : null} showDuration={showDurations} />
                    ))}
                  </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {extras.length > 0 && main.length > 0 && (
            <div className="card mt-3">
              <p className="font-bold">{t('Complementos')}</p>
              <p className="text-sm text-slate-500">{t('Añádelos a tu servicio al reservar.')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {extras.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1.5 text-sm font-semibold text-brand">
                    + {s.name}
                    {showPrices && <span className="font-normal opacity-80">· {hasOptions(s) || s.price_from ? t('desde') + ' ' : ''}{price(s.price, currency, rate)}</span>}
                  </span>
                ))}
              </div>
            </div>
          )}
          {rate && showPrices && (
            <p className="mt-3 text-center text-xs text-slate-500">{t('Cambio en CUP a la tasa de hoy')}{t(': 1 USD =')}{' '}{money(rate, 'CUP')}</p>
          )}
        </section>

        {team.length > 0 && main.length > 0 && (
          <section>
            <SectionTitle title={t('Nuestro equipo')} />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {team.map((s) => (
                <Link
                  key={s.id}
                  to={clientPath(business.slug, `reservar?p=${s.id}`)}
                  className="card flex flex-col items-center gap-2.5 py-5 text-center transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  {s.photo_url ? (
                    <img src={s.photo_url} alt="" loading="lazy" className="h-16 w-16 rounded-full object-cover shadow-md ring-4 ring-brand/10" />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand bg-gradient-to-br from-brand to-brand/60 text-2xl font-extrabold text-white shadow-md shadow-brand/20">
                      {s.name.trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="w-full truncate font-bold">{s.name}</span>
                  {s.specialty && <span className="-mt-2 w-full truncate text-sm text-slate-500">{s.specialty}</span>}
                  <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">{t('Reservar con {name}', { name: s.name.split(' ')[0] })}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {shows(look, 'show_gallery') && (business.gallery || []).length > 0 && <Gallery photos={business.gallery!} />}

        {rating && (business.reviews || []).length > 0 && <Reviews reviews={business.reviews!} rating={rating} tz={tz} />}

        {(showHours || business.address) && (
          <section className="card relative">
            {christmas && <Holly side="left" />}
            <SectionTitle title={t('Dónde y cuándo')} inCard />
            {business.address && (
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"><Ico name="pin" /></span>
                <p className="min-w-0 flex-1 font-semibold">{business.address}</p>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand/10 px-3.5 py-2 text-sm font-semibold text-brand transition hover:bg-brand/15"
                  >
                    <Ico name="navigate" className="h-4 w-4" /> {t('Cómo llegar')}
                  </a>
                )}
              </div>
            )}
            {showHours && (
              <>
                <div className={`grid grid-cols-7 gap-1.5 ${business.address ? 'mt-5' : ''}`}>
                  {WEEK.map((w) => {
                    const on = openDays.includes(w)
                    const isToday = today ? weekdayOf(today) === w : false
                    return (
                      <div
                        key={w}
                        className={`flex flex-col items-center rounded-xl py-2.5 text-xs font-semibold ${
                          isToday ? 'bg-brand text-white shadow-md shadow-brand/25' : on ? 'bg-brand/10 text-brand' : 'bg-slate-100 text-slate-500'
                        }`}
                        title={`${WEEKDAYS[w]}: ${on ? t('abierto') : t('cerrado')}`}
                      >
                        <span>{WEEKDAYS_SHORT[w]}</span>
                        {isToday && <span className="mt-0.5 text-xs font-medium">{t('Hoy')}</span>}
                      </div>
                    )
                  })}
                </div>
                {today && (
                  <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${todayOpen ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    {todayOpen ? t('Hoy estamos abiertos.') : t('Hoy está cerrado.')}{' '}
                    {t('Abrimos {days}.', { days: daysSummary(openDays, true) })}
                  </p>
                )}
              </>
            )}
          </section>
        )}

        {business.loyalty && (
          <section className="card flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/10 text-2xl" aria-hidden>🎁</span>
            <span>
              <span className="block font-bold">{t('Tarjeta de fidelidad')}</span>
              <span className="block text-sm text-slate-600">{t('Cada {n} visitas, un premio: {reward}. Los sellos se suman solos.', { n: business.loyalty.every, reward: business.loyalty.reward || t('pregúntanos') })}</span>
            </span>
          </section>
        )}

        {business.policies && (
          <section className="card">
            <SectionTitle title={t('Antes de tu cita')} inCard />
            <p className="whitespace-pre-line text-slate-700">{policyText(business.policies)}</p>
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
              <Ico name="refresh" className="mt-0.5 h-4 w-4 shrink-0" />
              {t('Puedes cancelar tu cita hasta {c} h antes, o cambiar el día o la hora hasta {r} h antes, desde el enlace que recibes al reservar.', { c: business.cancel_notice_hours, r: business.reschedule_notice_hours })}
            </p>
          </section>
        )}

        <InstallReminder appName={business.name} />

        <section className="card text-center">
          <p className="text-lg font-bold">{t('¿Tienes alguna pregunta?')}</p>
          <p className="text-sm text-slate-500">{t('Escríbenos y te respondemos.')}</p>
          {wa && (
            <LinkButton href={wa} variant="whatsapp" block newTab className="mt-4">
              <WhatsAppIcon /> {t('Escribir por WhatsApp')}
            </LinkButton>
          )}
        </section>
        <div className="space-y-1 text-center">
          {/* Lo mismo que el panel lateral del ordenador, para que en el móvil también se sepa */}
          {!business.policies && <p className="mx-auto flex max-w-sm items-start justify-center gap-2 text-sm text-slate-600 lg:hidden">
            <Ico name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            {t('Sin cuenta ni contraseña. Puedes cambiar o cancelar tu cita desde el enlace que recibes al reservar.')}
          </p>}
          <button onClick={tour.relaunch} className="mx-auto flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-900">
            <Ico name="help" className="h-4 w-4" /> {t('¿Cómo reservar? Ver guía rápida')}
          </button>
        </div>
        <PoweredBy hideBrand={business.hide_brand} />
      </main>

      {main.length > 0 && (
        <aside className="hidden lg:sticky lg:top-6 lg:block">
          <div className="card space-y-4 shadow-xl shadow-slate-900/5">
            <div>
              <p className="text-lg font-extrabold leading-tight">{business.name}</p>
            </div>
            {from && (
              <p className="text-sm text-slate-500">
                {t('Desde')} <span className="text-2xl font-extrabold tracking-tight text-slate-900">{from}</span>
              </p>
            )}
            {today && showHours && (
              <p className="flex items-center gap-2 text-sm font-medium text-slate-600">
                <span className={`h-2 w-2 rounded-full ${todayOpen ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                {todayOpen ? t('Abierto hoy') : t('Hoy cerrado')}
              </p>
            )}
            <Link
              to={book()}
              className="flex w-full items-center justify-center gap-2 rounded-btn bg-brand bg-btn-grad py-3.5 font-bold text-white shadow-lg shadow-brand/30 transition hover:brightness-105 active:scale-[0.98]"
            >
              <Ico name="calendar" /> {bookLabel}
            </Link>
            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-btn py-3 font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                <WhatsAppIcon className="h-5 w-5 text-[#25d366]" /> {t('Escribir por WhatsApp')}
              </a>
            )}
            <p className="flex items-start gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <Ico name="check" className="mt-px h-4 w-4 shrink-0 text-emerald-500" />
              {t('Sin cuenta ni contraseña. Puedes cambiar o cancelar tu cita desde el enlace que recibes al reservar.')}
            </p>
          </div>
        </aside>
      )}
      </div>

      {main.length > 0 && (
        <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur transition-transform duration-300 safe-bottom lg:hidden ${heroVisible ? 'pointer-events-none translate-y-full' : 'translate-y-0'}`} aria-hidden={heroVisible}>
          <div className="mx-auto flex max-w-xl items-center gap-3">
            {from && (
              <div className="shrink-0 leading-tight">
                <p className="text-xs text-slate-500">{t('Desde')}</p>
                <p className="font-extrabold">{from}</p>
              </div>
            )}
            <Link
              tabIndex={heroVisible ? -1 : undefined}
              to={book()}
              className="flex flex-1 items-center justify-center gap-2 rounded-btn bg-brand bg-btn-grad py-3.5 text-lg font-bold text-white shadow-lg shadow-brand/30 active:scale-[0.98]"
            >
              {bookLabel}
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
            </Link>
          </div>
        </div>
      )}
      {shown && (
        <ServiceSheet
          s={shown}
          original={business.services?.find((x) => x.id === shown.id) || shown}
          people={shown.price_from || shown.options?.some((o) => (o as { price_from?: boolean }).price_from) ? team.filter((p) => staffDoes(p, [shown.id])) : []}
          onClose={() => setShown(null)}
          to={book(shown.id)}
          bookLabel={bookLabel}
          price={showPrices ? (v: number) => price(v, currency, rate) : null}
          showDuration={showDurations}
        />
      )}
      <Tour steps={CLIENT_TOUR(business.name)} open={tour.open} onClose={tour.close} />
    </div>
  )
}

const CLIENT_TOUR = (name: string) => [
  { emoji: '👋', title: t('¡Bienvenido!'), text: t('Así reservas una cita con {name}: eliges el servicio, el día y la hora, pones tus datos y listo.', { name }) },
  { emoji: '✂️', title: t('Elige tu servicio'), text: t('Toca "Reservar cita" y marca lo que quieras — puedes elegir varios servicios a la vez.') },
  { emoji: '🗓️', title: t('Día y hora'), text: t('Solo vas a ver los horarios realmente libres. Si el negocio tiene varias personas, puedes elegir con quién prefieres tu cita.') },
  { emoji: '🔗', title: t('Guarda tu enlace'), text: t('Al reservar te damos un enlace único para VER, CAMBIAR o CANCELAR tu cita cuando quieras — sin necesidad de cuenta ni contraseña.') },
  { emoji: '🔔', title: t('Avisos'), text: t('Si quieres, desde tu cita puedes activar un aviso en tu teléfono para que te recordemos la cita el día antes.') },
  { emoji: '📱', title: t('Instálala en tu teléfono'), text: t('Si vas a reservar seguido, instala esta web en la pantalla de inicio de tu teléfono: se abre como una app, sin buscarla en el navegador.') },
]

/** "Lun a Sáb", "Lun, Mié y Vie", "Todos los días"... Con long: "de lunes a sábado", "lunes, miércoles y viernes" */
function daysSummary(days: number[], long = false): string {
  if (days.length === 7) return long ? t('todos los días') : t('Todos los días')
  // En inglés los días van con mayúscula
  const name = (w: number) => (long ? (IS_EN ? WEEKDAYS[w] : WEEKDAYS[w].toLowerCase()) : WEEKDAYS_SHORT[w])
  const idx = WEEK.map((w) => days.includes(w))
  const first = idx.indexOf(true)
  const last = idx.lastIndexOf(true)
  if (first >= 0 && idx.slice(first, last + 1).every(Boolean) && last > first) {
    return long ? t('de {a} a {b}', { a: name(WEEK[first]), b: name(WEEK[last]) }) : t('{a} a {b}', { a: name(WEEK[first]), b: name(WEEK[last]) })
  }
  const names = WEEK.filter((w) => days.includes(w)).map(name)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('y')} ${names[names.length - 1]}` : names[0] || ''
}

/** Tres datos rápidos bajo la portada */
function Highlights({ rating, from, days, count, christmas }: { christmas: boolean; rating: PublicBusiness['rating']; from: string | null; days: string | null; count: number }) {
  const items: { icon: string; value: string; label: string }[] = []
  if (rating) items.push({ icon: 'star', value: Number(rating.avg).toFixed(1), label: tn(rating.count, '{n} opinión', '{n} opiniones') })
  if (from) items.push({ icon: 'tag', value: from, label: t('desde') })
  if (days) items.push({ icon: 'clock', value: days, label: t('abrimos') })
  // El número de servicios solo si no hay nada mejor que mostrar
  if (items.length === 0 && count > 0) items.push({ icon: 'list', value: String(count), label: count === 1 ? t('servicio') : t('servicios') })
  if (items.length === 0) return null
  return (
    <div className="relative">
    {christmas && <Holly side="right" />}
    <div className={`grid divide-x divide-slate-100 rounded-2xl border border-slate-200 bg-white py-3.5 shadow-xl shadow-slate-900/5 ${items.length === 1 ? 'grid-cols-1' : items.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {items.slice(0, 3).map((it) => (
        <div key={it.icon} className="min-w-0 px-2 text-center">
          <p className="flex items-center justify-center gap-1 text-sm font-extrabold leading-tight sm:text-base">
            <Ico name={it.icon} className={`h-4 w-4 shrink-0 ${it.icon === 'star' ? 'text-amber-400' : 'text-brand'}`} />
            <span>{it.value}</span>
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500">{it.label}</p>
        </div>
      ))}
    </div>
    </div>
  )
}

/** Título de sección: solo el título (sin rótulo en mayúsculas encima, que es pura plantilla) */
function SectionTitle({ title, inCard }: { title: string; inCard?: boolean }) {
  return (
    <div className={inCard ? 'mb-4' : 'mb-3 px-1'}>
      <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
    </div>
  )
}

function ServiceCard({ s, onOpen, price, showDuration }: { s: PublicService; onOpen: () => void; price: string | null; showDuration: boolean }) {
  return (
    <button type="button" onClick={onOpen} className="group flex w-full items-center gap-4 px-4 py-4 text-left transition hover:bg-slate-50 active:bg-slate-100 sm:px-5">
      {s.photo_url && <img src={s.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />}
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{s.name}</span>
        {s.description && <span className="mt-0.5 line-clamp-2 text-sm text-slate-500">{s.description}</span>}
        {(showDuration || price) && (
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {price && <span className="font-extrabold text-slate-900">{price}</span>}
            {showDuration && s.duration_min > 0 && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Ico name="clock" className="h-3.5 w-3.5" /> {duration(s.duration_min)}
              </span>
            )}
          </span>
        )}
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand transition group-hover:bg-brand group-hover:text-white" aria-hidden>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
      </span>
    </button>
  )
}

/** Panel que se abre al tocar un servicio: sus fotos, la descripción entera, precios y el botón para reservarlo */
function ServiceSheet({ s, original, people, onClose, to, bookLabel, price, showDuration }: {
  s: WithFrom<PublicService>
  /** El servicio con su precio normal */
  original: PublicService
  /** Quienes lo hacen con precios distintos: sale el de cada uno */
  people: PublicStaff[]
  onClose: () => void
  to: string
  bookLabel: string
  /** null = el negocio no muestra precios */
  price: ((v: number) => string) | null
  showDuration: boolean
}) {
  const photos = [s.photo_url, ...(s.photos || [])].filter((u): u is string => Boolean(u))
  const [index, setIndex] = useState(0)
  const strip = useRef<HTMLDivElement>(null)
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: 'smooth' })
  const options = hasOptions(s) ? s.options! : []

  return (
    <Modal
      open
      onClose={onClose}
      title={s.name}
      footer={
        <Link
          to={to}
          className="flex w-full items-center justify-center gap-2 rounded-btn bg-brand bg-btn-grad py-3.5 text-lg font-bold text-white shadow-lg shadow-brand/30 active:scale-[0.98]"
        >
          {bookLabel}
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
        </Link>
      }
    >
      <div className="space-y-4">
        {photos.length > 0 && (
          <div className="relative -mx-5 -mt-4">
            {/* Se pasan deslizando con el dedo; en el ordenador, con las flechas o los puntos */}
            <div
              ref={strip}
              className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {photos.map((url, i) => (
                <img
                  key={url}
                  src={url}
                  alt={i === 0 ? s.name : ''}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  className="aspect-square w-full shrink-0 snap-center bg-slate-100 object-cover sm:aspect-[4/3]"
                />
              ))}
            </div>
            {photos.length > 1 && (
              <>
                <button
                  onClick={() => go(index - 1)}
                  disabled={index === 0}
                  aria-label={t('Foto anterior')}
                  className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow disabled:opacity-0 sm:flex"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 6l-6 6 6 6" /></svg>
                </button>
                <button
                  onClick={() => go(index + 1)}
                  disabled={index === photos.length - 1}
                  aria-label={t('Foto siguiente')}
                  className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow disabled:opacity-0 sm:flex"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" /></svg>
                </button>
                <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                  {photos.map((url, i) => (
                    <button
                      key={url}
                      onClick={() => go(i)}
                      aria-label={t('Foto {n}', { n: i + 1 })}
                      className={`h-2 rounded-full shadow transition-all ${i === index ? 'w-5 bg-white' : 'w-2 bg-white/60'}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {(price || showDuration) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {price && <span className="text-xl font-extrabold">{options.length || s.price_from ? `${t('desde')} ` : ''}{price(s.price)}</span>}
            {showDuration && s.duration_min > 0 && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Ico name="clock" className="h-4 w-4" /> {duration(s.duration_min)}
              </span>
            )}
          </div>
        )}

        {s.description ? (
          <p className="whitespace-pre-line leading-relaxed text-slate-700">{s.description}</p>
        ) : (
          photos.length === 0 && <p className="text-slate-500">{t('Reserva este servicio y elige el día y la hora que te vengan bien.')}</p>
        )}

        {options.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-bold">{s.multi_options ? t('Opciones (puedes elegir varias)') : t('Opciones')}</p>
            <div className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
              {options.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span>{o.name}</span>
                  {price && <span className="shrink-0 font-bold">{(o as { price_from?: boolean }).price_from ? `${t('desde')} ` : ''}{price(o.price)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {price && people.length > 1 && (
          <div>
            <p className="mb-2 text-sm font-bold">{t('Precio según quién te atienda')}</p>
            <div className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
              {people.map((p) => {
                const own = withPrices([original], p.prices)[0]
                return (
                  <div key={p.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                    <span>{p.name}</span>
                    <span className="shrink-0 text-right font-bold">
                      {own.options?.length
                        ? own.options.map((o) => <span key={o.id} className="block"><span className="text-sm font-normal text-slate-500">{o.name}</span> {price(o.price)}</span>)
                        : price(own.price)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

/** Próximas citas reservadas desde este móvil */
function MyBookings({ slug, tz }: { slug: string; tz: string }) {
  const [items, setItems] = useState<(SavedBooking & { data?: PublicBooking | null })[]>([])

  useEffect(() => {
    const upcoming = savedBookings(slug)
      .filter((b) => new Date(b.starts_at).getTime() > serverNow() - 3600000)
      .slice(0, 3)
    setItems(upcoming)
    upcoming.forEach((b) => {
      supabase.rpc('get_booking', { p_token: b.token }).then(({ data }) => {
        setItems((list) => list.map((x) => (x.token === b.token ? { ...x, data: data as PublicBooking | null } : x)))
      })
    })
  }, [slug])

  const visible = items.filter((i) => i.data === undefined || (i.data && i.data.status !== 'cancelada'))
  const hasHistory = savedBookings(slug).length > 0
  if (visible.length === 0) {
    if (!hasHistory) return null
    return (
      <Link to={clientPath(slug, 'mis-citas')} className="card flex items-center justify-between font-semibold">
        <span className="flex items-center gap-2"><Ico name="history" className="h-5 w-5 text-brand" /> {t('Mis citas')}</span>
        <span className="text-brand">{t('Ver historial')} →</span>
      </Link>
    )
  }
  return (
    <section className="card border-brand/30 bg-brand/5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{t('Tus próximas citas')}</h2>
        <Link to={clientPath(slug, 'mis-citas')} className="text-sm font-semibold text-brand">{t('Ver todas')}</Link>
      </div>
      <ul className="mt-2 divide-y divide-slate-100">
        {visible.map((b) => {
          const start = b.data?.starts_at || b.starts_at
          return (
            <li key={b.token}>
              <Link to={clientPath(slug, `cita/${b.token}`)} className="flex items-center justify-between gap-2 py-3">
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{dayTitle(dateKey(start, tz))}</span>
                  <span className="text-slate-500"> · {timeOf(start, tz, true)}</span>
                </span>
                {b.data && <StatusBadge status={b.data.status} />}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const current = open === null ? null : photos[open]

  useEffect(() => {
    if (open === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
      if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : (i + 1) % photos.length))
      if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, photos.length])

  return (
    <section>
      <SectionTitle title={t('Nuestros trabajos')} />
      {/* Mosaico: la primera foto más grande */}
      <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-2xl">
        {photos.map((p, i) => (
          <button
            key={p.id}
            onClick={() => setOpen(i)}
            className={`relative aspect-square overflow-hidden bg-slate-100 ${i === 0 && photos.length % 3 === 0 ? 'col-span-2 row-span-2' : ''}`}
          >
            <img src={p.url} alt={p.caption || t('Trabajo')} loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-105" />
          </button>
        ))}
      </div>
      {current && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90" onClick={() => setOpen(null)} role="dialog" aria-modal>
          <div className="flex justify-end p-3">
            <button className="rounded-full p-2 text-white/80 hover:bg-white/10" aria-label={t('Cerrar')}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center px-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={current.url}
              alt={current.caption || t('Trabajo')}
              className="max-h-[75dvh] max-w-full rounded-xl object-contain"
              onClick={() => setOpen(((open ?? 0) + 1) % photos.length)}
            />
          </div>
          <p className="p-4 pb-8 text-center text-white/90">
            {current.caption}
            <span className="ml-2 text-sm text-white/50">{(open ?? 0) + 1}/{photos.length}</span>
          </p>
        </div>
      )}
    </section>
  )
}

function Reviews({ reviews, rating, tz }: { reviews: PublicReview[]; rating: NonNullable<PublicBusiness['rating']>; tz: string }) {
  const [all, setAll] = useState(false)
  const shown = all ? reviews : reviews.slice(0, 3)
  return (
    <section id="opiniones" className="scroll-mt-4">
      <SectionTitle title={t('Lo que dicen nuestros clientes')} />
      <div className="card mb-2.5 flex items-center gap-4">
        <p className="text-5xl font-extrabold tracking-tight">{Number(rating.avg).toFixed(1)}</p>
        <div>
          <Stars value={Number(rating.avg)} size={20} />
          <p className="text-sm text-slate-500">{tn(rating.count, '{n} opinión de clientes reales', '{n} opiniones de clientes reales')}</p>
        </div>
      </div>
      <div className="space-y-2.5">
        {shown.map((r, i) => (
          <article key={i} className="card">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 font-bold text-brand">
                {r.name.trim().charAt(0).toUpperCase() || '·'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.name}</p>
                <p className="text-xs text-slate-400">{dayTitle(dateKey(r.created_at, tz))}</p>
              </div>
              <Stars value={r.rating} size={15} />
            </div>
            {r.comment && <p className="mt-3 text-slate-700">“{r.comment}”</p>}
            {r.reply && (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <b>{t('Respuesta del negocio:')}</b> {r.reply}
              </p>
            )}
          </article>
        ))}
      </div>
      {reviews.length > 3 && !all && (
        <button onClick={() => setAll(true)} className="mt-3 w-full rounded-btn py-2.5 text-sm font-semibold text-brand ring-1 ring-brand/30 hover:bg-brand/5">
          {t('Ver las {n} opiniones', { n: reviews.length })}
        </button>
      )}
    </section>
  )
}

function Ico({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  const paths: Record<string, string> = {
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
    clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    check: 'M5 12l5 5 9-10',
    star: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
    tag: 'M3 12V4h8l10 10-8 8L3 12zM7.5 8.5h.01',
    refresh: 'M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4',
    navigate: 'M3 11l18-8-8 18-2-8z',
    help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01',
    history: 'M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 2',
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill={name === 'star' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  )
}
