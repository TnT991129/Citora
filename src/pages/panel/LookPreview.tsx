import type { CSSProperties } from 'react'
import { BUTTON_SHAPES, FONTS, gradientCss, pageBackground, shows, type Appearance } from '../../lib/appearance'
import { cupRate, price } from '../../lib/format'
import { t } from '../../lib/i18n'
import type { Business } from '../../lib/types'
import { Announcement, BusinessHero } from '../public/shared'

/** Las variables de color, letra y botones de una apariencia, para verla sin guardarla */
export function lookStyle(look: Appearance, color: string): CSSProperties {
  return {
    fontFamily: FONTS[look.font || 'inter'].family,
    '--btn-radius': BUTTON_SHAPES[look.buttons || 'rounded'].radius,
    '--brand-rgb': hexToRgb(color),
    '--btn-gradient': (look.gradient_buttons && gradientCss(look)) || 'none',
    background: pageBackground(look) || '#f8fafc',
  } as CSSProperties
}

/** Cómo queda la web del negocio con una apariencia (Apariencia y Tienda de temas) */
export function LookPreview({ business, look, color }: { business: Business; look: Appearance; color: string }) {
  return (
    <div className="overflow-hidden rounded-3xl shadow-lg ring-1 ring-slate-200" style={lookStyle(look, color)}>
      <BusinessHero preview business={{ ...business, appearance: look }} />
      <div className="space-y-3 p-3">
        <Announcement text={look.announcement} />
        <div className="rounded-xl bg-white p-3 text-sm shadow-sm ring-1 ring-slate-200">
          <p className="font-bold">{t('Servicios')}</p>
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

/** "#f0532e" → "240 83 46" (formato de la variable --brand-rgb) */
function hexToRgb(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  return m ? `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}` : '240 83 46'
}
