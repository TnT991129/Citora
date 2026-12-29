// «Más» del móvil, Ayuda e «Invita y gana meses» del panel nuevo (ver nav.ts)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { InstallButton } from '../../components/InstallButton'
import { CopyButton } from '../../components/ui'
import { calendarDaysLeft } from '../../lib/format'
import { isPushSubscribed, pushSupported } from '../../lib/push'
import { supabase } from '../../lib/supabase'
import { publicUrl, referralUrl } from '../../lib/url'
import { APP_VERSION } from '../../lib/version'
import { shareLink, waLink } from '../../lib/whatsapp'
import { usePanel } from './context'
import { Icon } from './Panel'
import { Chip, Row, RowList, SectionTitle } from './rows'
import { SECTIONS } from './nav'
import { t as tx } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'

/** true / false si este móvil tiene los avisos; null mientras se mira (o si no se puede saber) */
export function usePushOnThisDevice(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null)
  useEffect(() => {
    if (!pushSupported()) return
    let alive = true
    // Sin service worker, ready no termina nunca: a los 3 segundos se deja de esperar
    const timer = window.setTimeout(() => alive && setOn(null), 3000)
    isPushSubscribed().then((v) => {
      window.clearTimeout(timer)
      if (alive) setOn(v)
    }, () => {})
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [])
  return on
}

/** «Más» (móvil): el buscador y todas las opciones a la vista, agrupadas por sección (Agenda y Clientes
 *  ya están en la barra de abajo); al final, la cuenta y la ayuda. Las herramientas ya no se activan: todas están en su sección. */
export default function More() {
  const { business, status, link, showNews } = usePanel()
  const push = usePushOnThisDevice()

  const planSub = business.comped
    ? tx('Cortesía · sin mensualidad')
    : status.status === 'prueba'
    ? tx('Prueba gratis · {v}', { v: calendarDaysLeft(status.trial_ends_at, business.timezone) <= 0 ? tx('último día') : tx('quedan {daysLeft} días', { daysLeft: calendarDaysLeft(status.trial_ends_at, business.timezone) }) })
    : status.paid_until && calendarDaysLeft(status.paid_until, business.timezone) === 0 ? tx('Vence hoy')
    : status.paid_until ? tx('Pagado hasta dentro de {max} días', { max: calendarDaysLeft(status.paid_until, business.timezone) }) : tx('Hasta cuándo está pagado y cómo pagar')

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{tx('Más')}</h1>

      <button type="button" onClick={openSearch} className="pn-cmd w-full max-w-none">
        <Icon name="search" className="h-4 w-4" />
        <span className="truncate">{tx('Buscar o ir a…')}</span>
      </button>

      {['pagina', 'equipo', 'atraer', 'dinero'].map((id) => SECTIONS.find((s) => s.id === id)!).map((s) => (
        <section key={s.id}>
          <SectionTitle>{s.id === 'equipo' ? tx('Equipo y reservas') : s.label}</SectionTitle>
          <div className="pn-grid">
            {s.items.filter((i) => i.sub !== undefined && !i.locked).map((i, n) => (
              // El tutorial señala la primera de cada sección (nav-pagina: el enlace para compartir)
              <Link key={i.id} to={link(i.sub)} className="pn-tile" data-tour={n === 0 ? `nav-${s.id}` : undefined}>
                <span className="pn-ti"><Icon name={i.icon} className="h-5 w-5" /></span>
                {i.label}
              </Link>
            ))}
          </div>
        </section>
      ))}

      <div>
        <SectionTitle>{tx('Tu cuenta')}</SectionTitle>
        <RowList>
          <Row
            icon="gear"
            title={tx('Ajustes y avisos')}
            sub={push === true ? tx('Avisos activados en este móvil') : push === false ? tx('Avisos sin activar en este móvil') : tx('Avisos, datos del negocio y tu cuenta')}
            to={link('ajustes')}
            tour="avisos"
            right={push === false ? <Chip>{tx('Actívalos')}</Chip> : undefined}
          />
          <Row icon="card" title={tx('Mensualidad')} sub={planSub} to={link('plan')} />
          <Row icon="gift" title={tx('Invita y gana meses')} sub={tx('1 mes gratis por cada negocio que invites')} to={link('invita')} />
          <Row icon="download" title={tx('Respaldo')} sub={tx('Descarga tus datos en Excel')} to={link('respaldo')} />
          <Row icon="help" title={tx('Ayuda')} sub={tx('Tutorial y hablar con una persona')} to={link('ayuda')} />
        </RowList>
      </div>

      <InstallButton appName={tx('tu panel')} label={tx('Instalar el panel en este móvil')} block />
      {!IS_INT && (
        <button onClick={showNews} className="mx-auto flex items-center gap-1.5 text-sm font-semibold text-brand">
          <Icon name="sparkles" className="h-4 w-4" /> {tx('Novedades de la versión')}{' '}{APP_VERSION}
        </button>
      )}
      <p className="-mt-3 text-center text-xs text-slate-400">{tx('Citora v')}{APP_VERSION}</p>
    </div>
  )
}

/** Abre el buscador «Buscar o ir a…» del panel (lo escucha Shell.tsx) */
export function openSearch() {
  window.dispatchEvent(new Event('pn:buscar'))
}

/** Ayuda: tutorial, hablar con una persona, el grupo de Citora y las novedades */
export function Help() {
  const { business, showTour, showNews, tutorial } = usePanel()
  const [support, setSupport] = useState<string | null>(null)
  const [community, setCommunity] = useState<string | null>(null)
  useEffect(() => {
    supabase.rpc('get_payment_info').then(({ data }) => {
      const info = data as { admin_whatsapp?: string; community_url?: string } | null
      setSupport(info?.admin_whatsapp || null)
      setCommunity(info?.community_url || null)
    }, () => {})
  }, [])
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{tx('Ayuda')}</h1>
      <RowList>
        <Row icon="sparkles" title={tx('Tutorial paso a paso')} sub={tx('Te enseñamos a usar tu panel en 2 minutos')} onClick={tutorial.active ? undefined : showTour} />
        {support && (
          <Row
            icon="whatsapp"
            title={tx('Hablar con una persona')}
            sub={tx('Te ayudamos por WhatsApp')}
            tint="bg-[#25D366]/15 text-[#128C7E]"
            href={waLink(support, tx('Hola, soy de {name} (código {code}) y necesito ayuda con Citora.', { name: business.name, code: business.code }))}
          />
        )}
        {community && (
          <Row
            icon="whatsapp"
            title={tx('Grupo de Citora en WhatsApp')}
            sub={tx('Novedades, consejos y dudas con otros negocios')}
            tint="bg-[#25D366]/15 text-[#128C7E]"
            href={community}
          />
        )}
        {!IS_INT && <Row icon="sparkles" title={tx('Novedades de la versión')} sub={tx('Citora v') + APP_VERSION} onClick={showNews} />}
        <Row icon="globe" title={tx('Ver mi página de reservas')} sub={tx('Así la ven tus clientes')} href={publicUrl(business.slug)} />
      </RowList>
      <InstallButton appName={tx('tu panel')} label={tx('Instalar el panel en este móvil')} block />
    </div>
  )
}

/** Invita y gana meses */
export function Invite() {
  const { business } = usePanel()
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{tx('Invita y gana meses')}</h1>
      <ReferralCard code={business.code} />
    </div>
  )
}

/** "Gana 1 mes gratis por cada negocio que invites": su enlace, para copiar o mandar, y cuántos se apuntaron */
function ReferralCard({ code }: { code: string }) {
  const [stats, setStats] = useState<{ invited: number; rewarded: number } | null>(null)
  useEffect(() => {
    supabase.rpc('get_my_referrals').then(({ data }) => data && setStats(data as { invited: number; rewarded: number }))
  }, [])
  const url = referralUrl(code)
  const text = tx('Te recomiendo Citora para que tus clientas reserven solas, sin escribirte. Crea tu app gratis con mi enlace y, cuando pagues tu primer mes, te regalan otro: {url}', { url })
  return (
    <section className="card space-y-3 bg-emerald-50/60 ring-1 ring-emerald-200">
      <div>
        <h2 className="font-bold">🎁 {tx('Gana 1 mes gratis por cada negocio que invites (sin límite)')}</h2>
        <p className="mt-1 text-sm text-slate-600">{tx('Cuando un negocio crea su app con tu enlace y paga su primer mes, los dos ganan un mes gratis. Cuantos más negocios invites, más meses ganas.')}</p>
      </div>
      <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <p className="text-xs font-semibold text-slate-500">{tx('Tu enlace de invitación')}</p>
        <p className="mt-0.5 break-all font-mono text-sm">{url}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={url} />
        <a href={shareLink(text)} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-btn bg-[#25D366] px-4 py-2 text-sm font-bold text-[#05301a]">
          {tx('Mandar por WhatsApp')}
        </a>
      </div>
      {stats && stats.invited > 0 && (
        <p className="text-sm font-semibold text-emerald-800">
          {stats.invited === 1
            ? tx('1 se apuntó con tu enlace · {m} ya pagó', { m: stats.rewarded })
            : tx('{n} se apuntaron con tu enlace · {m} ya pagaron (ganaste {m} meses)', { n: stats.invited, m: stats.rewarded })}
        </p>
      )}
    </section>
  )
}
