import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChristmasDecor } from '../../components/ChristmasDecor'
import { Alert, Button, Modal, flash } from '../../components/ui'
import { BUTTON_SHAPES, FONTS, isChristmas, loadFont, type Appearance } from '../../lib/appearance'
import { errorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { applyTheme, isThemeOn, themesFor, type Theme } from '../../lib/themes'
import { publicUrl } from '../../lib/url'
import { usePanel } from './context'
import { LookPreview, lookStyle } from './LookPreview'
import { t } from '../../lib/i18n'

interface Saved { appearance: Appearance; color_primary: string }

/** Tienda de temas: diseños listos para la web del negocio. Se ven antes y se ponen con un toque */
export default function Themes() {
  const { business, reloadBusiness, link } = usePanel()
  const [open, setOpen] = useState<Theme | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Cómo estaba antes de poner el último tema, para deshacerlo
  const [before, setBefore] = useState<Saved | null>(null)
  const current = business.appearance || {}
  const themes = useMemo(() => {
    const all = themesFor(business.business_type)
    // El de temporada, el primero en sus fechas
    return isChristmas() ? [...all].sort((a, b) => Number(Boolean(b.decor)) - Number(Boolean(a.decor))) : all
  }, [business.business_type])

  useEffect(() => themes.forEach((x) => loadFont(x.font)), [themes])

  const save = async (next: Saved, undo: Saved | null, msg: string) => {
    setBusy(true)
    setError(null)
    const { error } = await supabase.from('businesses').update(next).eq('id', business.id)
    setBusy(false)
    if (error) return setError(errorMessage(error))
    setBefore(undo)
    setOpen(null)
    flash(msg)
    await reloadBusiness()
  }

  const preview = open ? applyTheme(open, current, business.cover_url) : null

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">{t('Tienda de temas')}</h1>
        <p className="text-slate-600">{t('Diseños listos para tu página. Toca uno para verlo con tu negocio y ponerlo. Son gratis.')}</p>
      </div>

      {error && !open && <Alert>{error}</Alert>}
      {before && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <span className="font-semibold">{t('Tema puesto. Tu página ya lo tiene.')}</span>
          <span className="flex items-center gap-3">
            <a href={publicUrl(business.slug)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand">{t('Ver mi página')}</a>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => save(before, null, t('Como estaba antes'))}>{t('Deshacer')}</Button>
          </span>
        </div>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {themes.map((x) => {
          const on = isThemeOn(x, current, business.color_primary)
          return (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => { setError(null); setOpen(x) }}
                aria-label={on ? t('{name}, el que tienes puesto', { name: x.name }) : x.name}
                className={`card w-full overflow-hidden p-0 text-left transition hover:-translate-y-0.5 hover:shadow-md sm:p-0 ${on ? 'ring-2 ring-brand' : ''}`}
              >
                <Swatch theme={x} />
                <span className="block p-3">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold">{x.name}</span>
                    {on && <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-bold text-brand">{t('Puesto')}</span>}
                  </span>
                  <span className="mt-0.5 block text-sm leading-snug text-slate-500">{x.desc}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <p className="text-sm text-slate-500">
        {t('Un tema cambia los colores, la letra, los botones y el fondo. Tus textos, tus fotos y tus redes no se tocan. Después puedes retocar lo que quieras en')}{' '}
        <Link to={link('apariencia')} className="font-semibold text-brand">{t('Apariencia')}</Link>.
      </p>

      {open && preview && (
        <Modal
          open
          onClose={() => setOpen(null)}
          title={open.name}
          footer={
            <div className="space-y-2">
              {error && <Alert>{error}</Alert>}
              <Button block size="lg" loading={busy} onClick={() => save(preview, { appearance: current, color_primary: business.color_primary }, t('Tema puesto'))}>{t('Poner este tema')}</Button>
            </div>
          }
        >
          <div className="space-y-3">
            <LookPreview business={business} look={preview.appearance} color={preview.color_primary} />
            {open.decor && <p className="text-sm text-slate-500">{t('Los adornos se ven en tu página del 15 de noviembre al 7 de enero y luego se quitan solos. Tu logo y tu foto de portada no cambian. Los colores se quedan hasta que pongas otro tema.')}</p>}
            <p className="text-sm text-slate-500">{t('También cambia el color de los botones de tu panel.')}</p>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Muestra pequeña del tema: portada, letra y botón */
function Swatch({ theme }: { theme: Theme }) {
  const { appearance, color_primary } = applyTheme(theme, {}, null)
  return (
    <span className="lpx-keep block" style={lookStyle(appearance, color_primary)} aria-hidden>
      <span
        className="relative flex h-20 items-center justify-center px-2 text-center text-lg font-extrabold leading-tight text-[#fff]"
        style={{ background: theme.plainCover ? `linear-gradient(180deg, ${theme.color}, color-mix(in srgb, ${theme.color} 55%, #000))` : theme.color2 ? `linear-gradient(${theme.angle || 135}deg, ${theme.color}, ${theme.color2})` : theme.color, fontFamily: FONTS[theme.font].family }}
      >
        {theme.decor && <ChristmasDecor size="swatch" />}
        <span className="relative">{theme.name}</span>
      </span>
      <span className="flex justify-center py-3">
        <span
          className="bg-brand bg-btn-grad px-4 py-1.5 text-xs font-bold text-[#fff]"
          style={{ borderRadius: BUTTON_SHAPES[theme.buttons].radius }}
        >
          {t('Reservar')}
        </span>
      </span>
    </span>
  )
}
