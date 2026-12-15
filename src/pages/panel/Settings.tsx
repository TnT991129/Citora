import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Alert, BusinessAvatar, Button, Field, Toggle, flash } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { currencyFields, currencyMode, currencyOptions, slugify, type CurrencyMode } from '../../lib/format'
import { imageExt, resizeImage } from '../../lib/image'
import { isPushSubscribed, pushProblemMessage, pushSupported, subscribeOwnerPush, unsubscribePush } from '../../lib/push'
import { isIos, isStandalone } from '../../lib/pwa'
import { supabase } from '../../lib/supabase'
import { BUSINESS_TYPES } from '../../lib/templates'
import { panelUrl, publicUrl } from '../../lib/url'
import { InstallButton } from '../../components/InstallButton'
import { usePanel } from './context'
import { WaBusinessSetting } from './WaBusiness'
import { Icon } from './Panel'
import { LANG, setLang, t as tx, type Lang } from '../../lib/i18n'
import { IS_INT } from '../../lib/market'
import { hasModule } from '../../lib/plans'
import { DEFAULT_PANEL_BG, PANEL_THEMES, darkBackground, savedPanelBg, setPanelBg } from '../../lib/panelTheme'

export default function Settings() {
  const { business, reloadBusiness, slugChanged, link } = usePanel()
  const [form, setForm] = useState({
    name: business.name,
    slug: business.slug,
    business_type: business.business_type,
    whatsapp: business.whatsapp,
    address: business.address || '',
    description: business.description || '',
    currency: currencyMode(business),
    usd_rate: business.usd_rate ? String(business.usd_rate) : '',
  })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const save = async () => {
    if (form.name.trim().length < 2) return setError(tx('Escribe el nombre del negocio.'))
    const rate = Number(form.usd_rate)
    if (form.currency === 'AMBAS' && !(rate > 0)) return setError(tx('Escribe la tasa del dólar: cuántos CUP vale 1 USD.'))
    setBusy(true)
    setError(null)
    if (form.slug !== business.slug) {
      const { data: ok } = await supabase.rpc('check_slug_available', { p_slug: form.slug })
      if (!ok) {
        setBusy(false)
        return setError(tx('Ese enlace ya está en uso o no es válido.'))
      }
    }
    const { error } = await supabase.from('businesses').update({
      name: form.name.trim(),
      slug: form.slug,
      business_type: form.business_type,
      whatsapp: form.whatsapp.replace(/\D/g, ''),
      address: form.address.trim() || null,
      description: form.description.trim() || null,
      ...currencyFields(form.currency),
      ...(form.currency === 'AMBAS' ? { usd_rate: Math.round(rate * 100) / 100 } : {}),
    }).eq('id', business.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    flash(tx('Guardado'))
    if (form.slug !== business.slug) slugChanged(form.slug)
    reloadBusiness()
  }

  const uploadLogo = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const blob = await resizeImage(file, 320)
      const path = `${business.id}/logo-${Date.now()}.${imageExt(blob)}`
      const { error: upErr } = await supabase.storage.from('logos').upload(path, blob, { contentType: blob.type })
      if (upErr) throw upErr
      const { data } = supabase.storage.from('logos').getPublicUrl(path)
      const { error } = await supabase.from('businesses').update({ logo_url: data.publicUrl }).eq('id', business.id)
      if (error) throw error
      flash(tx('Logo actualizado'))
      reloadBusiness()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const removeLogo = async () => {
    await supabase.from('businesses').update({ logo_url: null }).eq('id', business.id)
    reloadBusiness()
  }

  return (
    <div className="space-y-5 pb-10">
      <h1 className="text-2xl font-extrabold">{tx('Ajustes')}</h1>

      <PushSection />
      <PanelColorSetting />
      <InstallButton appName={tx('tu panel')} label={tx('Instalar el panel en este móvil')} block />

      <section className="card space-y-4">
        <h2 className="font-bold">{tx('Logo')}</h2>
        <div className="flex items-center gap-4">
          <BusinessAvatar name={form.name} logo={business.logo_url} size={72} />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
              {business.logo_url ? tx('Cambiar logo') : tx('Subir logo')}
            </Button>
            {business.logo_url && <Button variant="ghost" size="sm" onClick={removeLogo}>{tx('Quitar')}</Button>}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) uploadLogo(f)
              e.target.value = ''
            }}
          />
        </div>
        <p className="text-xs text-slate-500">{tx('Se reduce en tu móvil antes de subirse, para gastar pocos datos.')}</p>
      </section>

      <section className="card space-y-4">
        <h2 className="font-bold">{tx('Tu negocio')}</h2>
        <Field label={tx('Nombre')}><input className="input" value={form.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label={tx('Enlace')} hint={<>{tx('Clientes:')}{' '}{publicUrl(form.slug).replace(/^https?:\/\//, '')}<br />{tx('Tu panel:')}{' '}{panelUrl(form.slug).replace(/^https?:\/\//, '')}</>}>
          <input className="input" value={form.slug} maxLength={40} onChange={(e) => set({ slug: slugify(e.target.value) })} />
        </Field>
        {form.slug !== business.slug && (
          <Alert kind="warning">{tx('Si cambias el enlace, el anterior dejará de funcionar. Tendrás que compartir el nuevo.')}</Alert>
        )}
        <Field label={tx('Tipo de negocio')}>
          <select className="input" value={form.business_type} onChange={(e) => set({ business_type: e.target.value })}>
            {BUSINESS_TYPES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="WhatsApp" hint={tx('Con código de país, ej. {v}.', { v: business.market === 'int' ? '1 305 555 1234' : '53 5555 5555' })}>
          <input className="input" type="tel" inputMode="tel" value={form.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} />
        </Field>
        <Field label={tx('Moneda')} hint={tx('En la que pones los precios de tus servicios y descuentos.')}>
          {business.market === 'int' ? (
            <select className="input" value={form.currency} onChange={(e) => set({ currency: e.target.value as CurrencyMode })}>
              {currencyOptions(true).map((c) => <option key={c.key} value={c.key}>{c.name} · {c.hint}</option>)}
            </select>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {currencyOptions(false).map((c) => (
                <button key={c.key} type="button" onClick={() => set({ currency: c.key })} className={`rounded-xl py-2.5 text-sm font-semibold ${form.currency === c.key ? 'bg-brand text-white' : 'bg-white ring-1 ring-slate-300'}`}>
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </Field>
        {form.currency === 'AMBAS' && (
          <Field label={tx('Tasa del dólar')} hint={tx('Tus precios van en USD y tus clientes ven también su cambio en CUP. Las citas ya hechas mantienen la tasa con la que se reservaron.')}>
            <div className="flex items-center gap-2">
              <span className="shrink-0 font-semibold text-slate-600">{tx('1 USD =')}</span>
              <input className="input" type="number" min={1} step="any" inputMode="decimal" placeholder={tx('Ej. 300')} value={form.usd_rate} onChange={(e) => set({ usd_rate: e.target.value })} />
              <span className="shrink-0 font-semibold text-slate-600">CUP</span>
            </div>
          </Field>
        )}
        {currencyFields(form.currency).currency !== business.currency && (
          <Alert kind="warning">{tx('Los precios no se convierten solos: revisa tus servicios y descuentos después de guardar. Las citas ya hechas se verán en la nueva moneda.')}</Alert>
        )}
        <Field label={tx('Dirección')}><input className="input" value={form.address} maxLength={120} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label={tx('Descripción corta')} hint={tx('Aparece debajo del nombre en tu web.')}>
          <input className="input" value={form.description} maxLength={140} onChange={(e) => set({ description: e.target.value })} placeholder={tx('Ej. Uñas con amor en el centro de Matanzas')} />
        </Field>
        <p className="text-sm text-slate-500">
          {tx('El color, los degradados, la portada y la letra están en')}{' '}<Link to={link('apariencia')} className="font-semibold text-brand">{tx('Apariencia')}</Link>{tx('. Las reglas de reserva y lo que leen tus clientas están en')}{' '}<Link to={link('politicas')} className="font-semibold text-brand">{tx('Políticas')}</Link>.
        </p>
      </section>

      {error && <Alert>{error}</Alert>}
      <Button block size="lg" onClick={save} loading={busy}>{tx('Guardar cambios')}</Button>

      <LanguageSetting />

      <WaBusinessSetting />

      {IS_INT && <HideBrandSetting />}
      {IS_INT && <RequireEmailSetting />}

      <section className="card">
        <h2 className="font-bold">{tx('Cuenta')}</h2>
        <p className="mt-1 text-sm text-slate-500">{tx('Código de tu negocio:')}{' '}<b>{business.code}</b> {tx('(úsalo al pagar).')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/restablecer" className="inline-flex items-center rounded-btn bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300">{tx('Cambiar mi contraseña')}</Link>
          <Button variant="secondary" onClick={() => supabase.auth.signOut()}>{tx('Cerrar sesión')}</Button>
        </div>
      </section>

      <DeleteAccount />
    </div>
  )
}

/** Color de fondo del panel (en este dispositivo): negro, azul noche, vino… o cualquier color oscuro */
function PanelColorSetting() {
  const [bg, setBg] = useState(() => savedPanelBg() || DEFAULT_PANEL_BG)
  const pick = (hex: string) => {
    setBg(hex)
    setPanelBg(hex)
  }
  const preset = PANEL_THEMES.find((p) => p.bg === bg)
  return (
    <section className="card">
      <h2 className="font-bold">{tx('Colores del panel')}</h2>
      <p className="mt-1 text-sm text-slate-500">{tx('Elige el color de fondo de tu panel en este dispositivo. Los botones y acentos siguen el color de tu negocio.')}</p>
      <div role="radiogroup" aria-label={tx('Colores del panel')} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PANEL_THEMES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={bg === p.bg}
            onClick={() => pick(p.bg)}
            className={`flex min-h-11 items-center gap-2 rounded-btn px-3 text-sm font-semibold ring-1 transition ${
              bg === p.bg ? 'ring-2 ring-brand' : 'ring-slate-300 hover:ring-slate-400'
            }`}
          >
            <span className="h-6 w-6 shrink-0 rounded-full ring-1 ring-slate-400/60" style={{ background: p.bg }} aria-hidden />
            {tx(p.name)}
          </button>
        ))}
      </div>
      <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-slate-700">
        <span
          className={`relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-slate-300 ${!preset ? 'ring-2 ring-brand' : ''}`}
          style={{ background: preset ? 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' : bg }}
        >
          <input
            type="color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={bg}
            onChange={(e) => pick(darkBackground(e.target.value))}
            aria-label={tx('Elegir cualquier color')}
          />
        </span>
        {tx('Otro color')}
      </label>
    </section>
  )
}

/** Idioma del panel en este móvil (español o inglés). Al cambiarlo, la app se recarga en el nuevo */
function LanguageSetting() {
  const options: { id: Lang; label: string }[] = [
    { id: 'es', label: 'Español' },
    { id: 'en', label: 'English' },
  ]
  return (
    <section className="card">
      <h2 className="font-bold">{tx('Idioma del panel')}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {IS_INT
          ? tx('Elige en qué idioma ves tu panel. Los avisos que te llegan salen en el mismo idioma.')
          : tx('Elige en qué idioma ves tu panel en este móvil. Tu web y los mensajes a tus clientes siguen en español.')}
      </p>
      <div role="radiogroup" aria-label={tx('Idioma del panel')} className="mt-3 grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={LANG === o.id}
            lang={o.id}
            onClick={() => o.id !== LANG && setLang(o.id)}
            className={`min-h-11 rounded-btn px-4 text-sm font-semibold ring-1 transition ${
              LANG === o.id ? 'bg-brand text-white ring-brand' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </section>
  )
}

/** Pro y Equipo (internacional): quitar «Reservas con Citora» del pie de su web (businesses.hide_brand) */
function HideBrandSetting() {
  const { business, status, reloadBusiness, link } = usePanel()
  const allowed = hasModule(status.effective_plan, 'marca')
  const [on, setOn] = useState(Boolean(business.hide_brand))
  const toggle = async (v: boolean) => {
    setOn(v)
    const { error } = await supabase.from('businesses').update({ hide_brand: v }).eq('id', business.id)
    if (error) {
      setOn(!v)
      return flash(errorMessage(error))
    }
    await reloadBusiness()
    flash(v ? tx('Tu web ya no muestra la marca de Citora') : tx('Tu web vuelve a mostrar «Reservas con Citora»'))
  }
  return (
    <section className="card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold">{tx('Tu web sin la marca de Citora')}</h2>
          <p className="mt-1 text-sm text-slate-500">{tx('Quita «Reservas con Citora» del pie de tu web, para que se vea 100 % tuya.')}</p>
        </div>
        {allowed && <Toggle checked={on} onChange={toggle} label={tx('Tu web sin la marca de Citora')} />}
      </div>
      {!allowed && (
        <p className="mt-2 text-sm text-slate-600">
          {tx('Incluido en los planes Pro y Equipo.')}{' '}
          <Link to={link('plan')} className="font-semibold text-brand underline">{tx('Ver planes')}</Link>
        </p>
      )}
    </section>
  )
}

/** Pro y Equipo (internacional): pedir el correo como obligatorio al reservar (businesses.require_email).
    Por defecto es opcional: cada campo obligatorio hace que alguien deje la reserva a medias */
function RequireEmailSetting() {
  const { business, status, reloadBusiness, link } = usePanel()
  const allowed = hasModule(status.effective_plan, 'correo')
  const [on, setOn] = useState(Boolean(business.require_email))
  const toggle = async (v: boolean) => {
    setOn(v)
    const { error } = await supabase.from('businesses').update({ require_email: v }).eq('id', business.id)
    if (error) {
      setOn(!v)
      return flash(errorMessage(error))
    }
    await reloadBusiness()
    flash(v ? tx('Ahora el correo es obligatorio al reservar') : tx('Ahora el correo es opcional al reservar'))
  }
  return (
    <section className="card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold">{tx('Pedir el correo obligatorio')}</h2>
          <p className="mt-1 text-sm text-slate-500">{tx('Tus clientes reciben por correo la confirmación y un recordatorio el día antes. Si lo haces obligatorio, todos lo recibirán, pero algunos pueden dejar la reserva a medias: actívalo si tienes muchas ausencias.')}</p>
        </div>
        {allowed && <Toggle checked={on} onChange={toggle} label={tx('Pedir el correo obligatorio')} />}
      </div>
      {!allowed && (
        <p className="mt-2 text-sm text-slate-600">
          {tx('Incluido en los planes Pro y Equipo.')}{' '}
          <Link to={link('plan')} className="font-semibold text-brand underline">{tx('Ver planes')}</Link>
        </p>
      )}
    </section>
  )
}

/** El dueño borra para siempre su cuenta y su negocio (ver delete_my_account): con el código del negocio */
function DeleteAccount() {
  const { business, status } = usePanel()
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async () => {
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('delete_my_account', { p_code: code.trim() })
    if (error) {
      setBusy(false)
      return setError(errorMessage(error))
    }
    await supabase.auth.signOut().catch(() => {})
    window.location.assign(import.meta.env.BASE_URL || '/')
  }

  return (
    <section className="card">
      <h2 className="font-bold">{tx('Borrar mi cuenta')}</h2>
      <p className="mt-1 text-sm text-slate-500">{tx('Borra para siempre tu negocio, tu web, tus citas, tus clientes y tu cuenta. No se puede deshacer.')}</p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 text-sm font-semibold text-red-600 underline">{tx('Quiero borrar mi cuenta')}</button>
      ) : (
        <div className="mt-3 space-y-3">
          {status.status === 'activo' && !business.comped && (
            <Alert kind="warning">{tx('Tu plan está pagado: si borras la cuenta, pierdes los días que te quedan.')}</Alert>
          )}
          <p className="text-sm text-slate-600">{tx('Si quieres guardar tus datos, descarga antes el respaldo en Excel (Más → Respaldo de datos).')}</p>
          <Field label={tx('Para confirmar, escribe el código de tu negocio: {code}', { code: business.code })}>
            <input className="input font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
          </Field>
          {error && <Alert>{error}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={remove} loading={busy} disabled={code.trim().toUpperCase() !== business.code.toUpperCase()}>{tx('Borrar para siempre')}</Button>
            <Button variant="secondary" onClick={() => { setOpen(false); setCode(''); setError(null) }} disabled={busy}>{tx('Cancelar')}</Button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Lo más importante de Ajustes, arriba y grande: sin avisos, el dueño no se entera de las reservas */
function PushSection() {
  const { markStep, refreshProgress } = usePanel()
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  // Por qué no se pudieron activar: se queda a la vista con lo que hay que tocar
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    if (pushSupported()) isPushSubscribed().then(setOn)
  }, [])

  // iPhone sin la app instalada: allí los avisos no existen hasta instalarla en la pantalla de inicio
  if (!pushSupported()) {
    if (!isIos() || isStandalone()) return null
    return (
      <section className="card bg-amber-50/70 ring-1 ring-amber-200">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600"><Icon name="bell" className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">{tx('Avisos en este móvil')}</h2>
            <p className="text-sm text-slate-600">
              {tx('En iPhone, los avisos solo funcionan con la app instalada. Toca Compartir → «Añadir a pantalla de inicio», abre Citora desde ese icono y actívalos aquí.')}
            </p>
          </div>
        </div>
        <div className="mt-4"><InstallButton appName={tx('tu panel')} label={tx('Cómo instalarla')} block /></div>
      </section>
    )
  }

  const toggle = async (v: boolean) => {
    setBusy(true)
    setProblem(null)
    const res = v ? await subscribeOwnerPush() : await unsubscribePush().then(() => true as const)
    setBusy(false)
    if (res !== true) return setProblem(pushProblemMessage(res))
    setOn(v)
    if (v) markStep('avisos')
    void refreshProgress()
    flash(v ? tx('Avisos activados en este móvil') : tx('Avisos desactivados en este móvil'))
  }

  return (
    <section className={`card ${on === false ? 'bg-amber-50/70 ring-1 ring-amber-200' : ''}`}>
      <div className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
          <Icon name="bell" className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{tx('Avisos en este móvil')}</h2>
          <p className="text-sm text-slate-600">
            {on
              ? tx('Te avisaremos al momento cuando alguien reserve, cambie o cancele.')
              : tx('Ahora mismo no te enteras cuando un cliente reserva. Actívalos en cada móvil que uses.')}
          </p>
        </div>
        {on !== null && <Toggle checked={on} onChange={toggle} label={tx('Avisos en este móvil')} />}
      </div>
      {on === false && <Button block className="mt-4" onClick={() => toggle(true)} loading={busy}><Icon name="bell" className="h-4 w-4" /> {tx('Activar avisos')}</Button>}
      {busy && on !== false && <p className="mt-2 text-xs text-slate-400">{tx('Guardando…')}</p>}
      {problem && <div className="mt-3"><Alert kind="warning">{problem}</Alert></div>}
    </section>
  )
}
