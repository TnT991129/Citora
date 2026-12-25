import type { CSSProperties } from 'react'
import { Holly } from '../../components/ChristmasDecor'
import { BUTTON_SHAPES, FONTS, gradientCss, pageBackground, shows, type Appearance } from '../../lib/appearance'
import { inkRgb } from '../../lib/brand'
import { cupRate, price } from '../../lib/format'
import { t } from '../../lib/i18n'
import type { Business } from '../../lib/types'
import { Announcement, BusinessHero } from '../public/shared'

/** Las variables de color, letra y botones de una apariencia, para verla sin guardarla. Quien las use
 *  lleva la clase lpx-keep: dentro no se aplican los colores del panel oscuro */
export function lookStyle(look: Appearance, color: string): CSSProperties {
  const rgb = hexToRgb(color)
  return {
    fontFamily: FONTS[look.font || 'inter'].family,
    '--btn-radius': BUTTON_SHAPES[look.buttons || 'rounded'].radius,
    '--brand-rgb': rgb.join(' '),
    '--brand-ink-rgb': inkRgb(rgb).join(' '),
    color: '#0f172a',
    '--btn-gradient': (look.gradient_buttons && gradientCss(look)) || 'none',
    // Sobre blanco: el tono suave de «Con tu color» es transparente y el panel puede ser oscuro
    background: look.page_bg === 'tinted' ? `color-mix(in srgb, ${color} 7%, #fff)` : pageBackground(look) || '#f8fafc',
  } as CSSProperties
}

/** Cómo queda la web del negocio con una apariencia (Apariencia y Tienda de temas) */
export function LookPreview({ business, look, color }: { business: Business; look: Appearance; color: string }) {
  const christmas = look.decor === 'navidad'
  return (
    <div className="lpx-keep overflow-hidden rounded-3xl shadow-lg ring-1 ring-slate-200" style={{ ...lookStyle(look, color), ...(christmas ? { background: '#faf7f4' } : {}) }}>
      <BusinessHero preview business={{ ...business, appearance: look }} />
      <div className="space-y-3 p-3">
        <Announcement text={look.announcement} christmas={christmas} />
        <div className="relative rounded-xl bg-white p-3 text-sm shadow-sm ring-1 ring-slate-200">
          {christmas && <Holly side="right" />}
          <p className="font-bold">{t('Servicios')}{christmas && <span aria-hidden className="ml-1.5 text-xs text-[#d9a62e]">★</span>}</p>
          <div className="mt-1 flex justify-between">
            <span>
              {t('Servicio de ejemplo')}
              {shows(look, 'show_durations') && <span className="block text-xs text-slate-500">{t('45 min')}</span>}
            </span>
            {shows(look, 'show_prices') && <span className="font-semibold">{business.currency === 'CUP' ? price(500, 'CUP') : price(business.currency === 'USD' ? 5 : 20, business.currency, cupRate(business))}</span>}
          </div>
        </div>
        <div className="rounded-btn bg-brand bg-btn-grad py-3 text-center font-bold text-white">{look.book_label || t('Reservar cita')}</div>
      </div>
    </div>
  )
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [240, 83, 46]
}
