import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CandyBorder, ChristmasDecor, Holly } from '../../components/ChristmasDecor'
import { ThemeToggle } from '../../components/ThemeToggle'
import { BusinessAvatar } from '../../components/ui'
import { applyAppearance, gradientCss, isChristmas, socialUrl } from '../../lib/appearance'
import { setBrandColor } from '../../lib/brand'
import { setAppManifest } from '../../lib/pwa'
import { errorMessage } from '../../lib/errors'
import { goToMarket } from '../../lib/market'
import { supabase } from '../../lib/supabase'
import type { PublicBusiness } from '../../lib/types'
import { clientPath } from '../../lib/url'
import { LangSwitch } from '../../components/LangSwitch'
import { t, tn } from '../../lib/i18n'

/** Carga los datos públicos de un negocio y aplica su color */
export function usePublicBusiness(slug: string | undefined) {
  const [business, setBusiness] = useState<PublicBusiness | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) return
    let alive = true
    supabase.rpc('get_public_business', { p_slug: slug }).then(({ data, error }) => {
      if (!alive) return
      if (error) {
        setError(errorMessage(error))
        return
      }
      const b = data as PublicBusiness | null
      // Negocio de la otra versión (Cuba o internacional): se abre allí
      if (b && goToMarket(b.market)) return
      setBusiness(b)
      if (b) {
        setBrandColor(b.color_primary)
        applyAppearance(b.appearance)
        document.title = b.name
        setAppManifest({ name: b.name, path: clientPath(b.slug).slice(1), color: b.color_primary, logo: b.logo_url })
      }
    })
    return () => {
      alive = false
    }
  }, [slug])

  return { business, error }
}

/** Cabecera de las páginas del cliente. "onBack": la flecha vuelve al paso anterior (en la reserva) en vez de a la web del negocio */
export function PublicHeader({ business, back, onBack }: { business: Pick<PublicBusiness, 'name' | 'slug' | 'logo_url'>; back?: boolean; onBack?: () => void }) {
  const arrow = <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
        {back && (onBack ? (
          <button type="button" onClick={onBack} className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100" aria-label={t('Paso anterior')}>
            {arrow}
          </button>
        ) : (
          <Link to={clientPath(business.slug)} className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100" aria-label={t('Volver')}>
            {arrow}
          </Link>
        ))}
        <Link to={clientPath(business.slug)} className="flex min-w-0 flex-1 items-center gap-2.5">
          <BusinessAvatar name={business.name} logo={business.logo_url} size={34} />
          <span className="truncate font-bold">{business.name}</span>
        </Link>
        <LangSwitch />
        <ThemeToggle />
      </div>
    </header>
  )
}

/** Cabecera de la web del negocio: portada (imagen o color), logo, nombre y redes. También sirve de vista previa en el panel.
 *  "status": aviso de si hoy abre; "actions": botones bajo los datos (reservar, WhatsApp...). */
export function BusinessHero({ business, rating, preview, status, actions }: {
  business: Pick<PublicBusiness, 'name' | 'logo_url' | 'description' | 'address' | 'cover_url' | 'appearance'>
  rating?: PublicBusiness['rating']
  preview?: boolean
  status?: { open: boolean; label: string } | null
  actions?: ReactNode
}) {
  const a = business.appearance || {}
  const gradient = gradientCss(a)
  const withImage = Boolean(business.cover_url) && (a.cover_style === 'image' || !a.cover_style)
  const withGradient = !withImage && a.cover_style === 'gradient' && Boolean(gradient)
  // En la vista previa del panel se ven siempre; en la web, solo en sus fechas
  const christmas = a.decor === 'navidad' && (preview || isChristmas())
  const socials = [
    a.instagram && { key: 'instagram', href: socialUrl.instagram(a.instagram), label: 'Instagram' },
    a.facebook && { key: 'facebook', href: socialUrl.facebook(a.facebook), label: 'Facebook' },
    a.tiktok && { key: 'tiktok', href: socialUrl.tiktok(a.tiktok), label: 'TikTok' },
    a.maps_url && { key: 'maps', href: a.maps_url, label: t('Cómo llegar') },
  ].filter(Boolean) as { key: keyof typeof SOCIAL_ICONS; href: string; label: string }[]

  return (
    <div
      className={`relative overflow-hidden text-white ${preview ? 'pb-8 pt-6' : 'pb-20 pt-12 sm:pt-16'} ${withImage ? 'bg-slate-900 bg-cover bg-center' : 'bg-brand'}`}
      style={withImage ? { backgroundImage: `url("${business.cover_url}")` } : withGradient ? { backgroundImage: gradient! } : undefined}
    >
      {/* Oscurece la foto para que el texto se lea bien */}
      {withImage && <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/45 to-black/75" />}
      {/* Luces suaves sobre el color, para que no sea un bloque plano */}
      {!withImage && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 0%, rgb(255 255 255 / 0.28), transparent 45%), radial-gradient(circle at 100% 100%, rgb(0 0 0 / 0.22), transparent 55%)',
          }}
        />
      )}
      {/* Sin foto, el rojo se oscurece hacia abajo para que resalten las luces */}
      {christmas && !withImage && <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent to-black/45" />}
      {christmas && <ChristmasDecor size={preview ? 'preview' : 'page'} />}
      {!preview && (
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
          <LangSwitch onImage />
          <ThemeToggle onImage />
        </div>
      )}
      <div className="relative mx-auto max-w-xl px-4 text-center">
        <div className="flex justify-center">
          <div className={`relative rounded-[1.6rem] bg-white/15 p-1.5 shadow-2xl shadow-black/20 backdrop-blur ${preview ? '' : 'sm:p-2'}`}>
            <BusinessAvatar name={business.name} logo={business.logo_url} size={preview ? 56 : 88} inverted />
          </div>
        </div>
        {a.tagline && <p className={`mt-4 text-xs font-bold uppercase tracking-[0.2em] text-white/80 ${preview ? 'mt-3' : ''}`}>{a.tagline}</p>}
        <h1 className={`font-extrabold tracking-tight ${a.tagline ? 'mt-1' : 'mt-4'} ${preview ? 'text-xl' : 'text-3xl sm:text-4xl'}`}>{business.name}</h1>
        {business.description && <p className="mx-auto mt-2 max-w-md text-white/90">{business.description}</p>}
        {(status || (rating && rating.count > 0)) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {status && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-sm font-semibold backdrop-blur">
                <span className={`h-2 w-2 rounded-full ${status.open ? 'bg-emerald-300' : 'bg-white/50'}`} />
                {status.label}
              </span>
            )}
            {rating && rating.count > 0 && (
              <a href="#opiniones" className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-sm font-semibold backdrop-blur">
                <span className="text-amber-300">★</span> {Number(rating.avg).toFixed(1)}
                <span className="font-normal text-white/80">· {tn(rating.count, '{n} opinión', '{n} opiniones')}</span>
              </a>
            )}
          </div>
        )}
        {business.address && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-white/85">
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={SOCIAL_ICONS.maps} />
            </svg>
            {business.address}
          </p>
        )}
        {actions && <div className="mt-6">{actions}</div>}
        {socials.length > 0 && (
          <div className="mt-4 flex justify-center gap-2">
            {socials.map((x) => (
              <a
                key={x.key}
                href={preview ? undefined : x.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={x.label}
                title={x.label}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={SOCIAL_ICONS[x.key]} />
                </svg>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const SOCIAL_ICONS = {
  instagram: 'M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 16a4 4 0 100-8 4 4 0 000 8zM17.5 6.5h.01',
  facebook: 'M15 3h-2.5A3.5 3.5 0 009 6.5V9H7v3.5h2V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 011-1H15z',
  tiktok: 'M14 3v11.5a3.5 3.5 0 11-3.5-3.5M14 3c.5 2.5 2.5 4.5 5 4.5',
  maps: 'M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
}

/** Aviso destacado del negocio (ej. "Esta semana 20% en tintes") */
export function Announcement({ text, christmas }: { text?: string; christmas?: boolean }) {
  if (!text) return null
  return (
    <div className={`relative flex items-center gap-3 rounded-2xl bg-amber-50 px-4 font-semibold text-amber-900 shadow-sm ${christmas ? 'py-4' : 'py-3 ring-1 ring-amber-200'}`}>
      {christmas && <><CandyBorder /><Holly side="left" /></>}
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" />
        </svg>
      </span>
      <span className="min-w-0">{text}</span>
    </div>
  )
}

/** Pie de la web del negocio. Con Pro o Equipo (internacional), el negocio puede quitar "Reservas con
 * Citora" (hide_brand, ver get_public_business); los enlaces legales se quedan siempre. */
export function PoweredBy({ hideBrand = false }: { hideBrand?: boolean }) {
  return (
    <p className="space-x-2 py-6 text-center text-xs text-slate-500">
      {!hideBrand && <><span>{t('Reservas con')} <Link to="/" className="inline-block py-3 font-semibold text-slate-600">Citora</Link></span>
      <span aria-hidden>·</span></>}
      <Link to="/terminos" className="inline-block py-3 underline hover:text-slate-700">{t('Términos')}</Link>
      <span aria-hidden>·</span>
      <Link to="/privacidad" className="inline-block py-3 underline hover:text-slate-700">{t('Privacidad')}</Link>
    </p>
  )
}

export function Closed({ business }: { business: PublicBusiness }) {
  return (
    <div className="min-h-dvh">
      <PublicHeader business={business} />
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="flex justify-center"><BusinessAvatar name={business.name} logo={business.logo_url} size={72} /></div>
        <h1 className="mt-4 text-2xl font-bold">{business.name}</h1>
        <p className="mt-2 text-slate-600">{t('Este negocio no está recibiendo reservas en este momento.')}</p>
      </main>
      <PoweredBy hideBrand={business.hide_brand} />
    </div>
  )
}

/** Estrellas de 1 a 5. Si se pasa onChange, se pueden pulsar. */
export function Stars({ value, onChange, size = 20 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role={onChange ? 'radiogroup' : 'img'} aria-label={t('{n} de 5 estrellas', { n: value })}>
      {[1, 2, 3, 4, 5].map((n) => {
        const star = (
          <svg viewBox="0 0 24 24" width={size} height={size} className={n <= Math.round(value) ? 'text-amber-400' : 'text-slate-300'} fill="currentColor" aria-hidden>
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
          </svg>
        )
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={n === value} aria-label={t('{n} estrellas', { n })} onClick={() => onChange(n)} className="p-1 active:scale-90">
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        )
      })}
    </span>
  )
}

export function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-3 p-6 text-center">{children}</div>
}
