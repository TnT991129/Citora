import { describe, expect, it } from 'vitest'
import { isChristmas, type Appearance } from './appearance'
import { applyTheme, isThemeOn, THEMES, themesFor } from './themes'

const mine: Appearance = {
  tagline: 'Desde 2015', announcement: '20%', book_label: 'Pide cita', thanks_message: 'Gracias', instagram: 'leo', maps_url: 'https://x',
  show_prices: false, color2: '#111111', gradient_buttons: true, cover_style: 'gradient', font: 'nunito',
}
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('tienda de temas', () => {
  it('no toca textos, redes ni qué se muestra', () => {
    for (const th of THEMES) {
      const { appearance: a, color_primary } = applyTheme(th, mine, null)
      for (const k of ['tagline', 'announcement', 'book_label', 'thanks_message', 'instagram', 'maps_url', 'show_prices'] as const) expect(a[k]).toBe(mine[k])
      expect(color_primary).toBe(th.color)
      expect(a.color2).toBe(th.color2)
      expect(isThemeOn(th, a, color_primary), th.id).toBe(true)
      expect(THEMES.filter((x) => isThemeOn(x, a, color_primary))).toHaveLength(1)
    }
  })
  it('respeta la foto de portada, salvo si el dueño eligió no usarla', () => {
    expect(applyTheme(THEMES[0], {}, 'foto.jpg').appearance.cover_style).toBe('image')
    expect(applyTheme(THEMES[0], mine, 'foto.jpg').appearance.cover_style).toBe('gradient')
    expect(applyTheme(THEMES[0], {}, null).appearance.cover_style).toBe('gradient')
  })
  it('el texto blanco se lee sobre todos los colores', () => {
    for (const c of THEMES.flatMap((x) => [x.color, x.color2]).filter((x): x is string => Boolean(x))) {
      expect(1.05 / (lum(c) + 0.05), c).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('los adornos de Navidad salen en sus fechas y se van al poner otro tema', () => {
    expect([[10, 14], [10, 15], [11, 25], [0, 7], [0, 8], [6, 1]].map(([m, d]) => isChristmas(new Date(2026, m, d)))).toEqual([false, true, true, true, false, false])
    const on = applyTheme(THEMES.find((x) => x.id === 'navidad')!, {}, null).appearance
    expect(on.decor).toBe('navidad')
    expect(on.cover_style).toBe('color')
    expect(applyTheme(THEMES.find((x) => x.id === 'navidad')!, {}, 'foto.jpg').appearance.cover_style).toBe('image')
    expect(applyTheme(THEMES[0], on, null).appearance.decor).toBeUndefined()
  })
  it('los de su tipo de negocio, primero', () => {
    expect(themesFor('spa')[0].id).toBe('spa')
    expect(themesFor('barberia').slice(0, 3).every((x) => x.types.includes('barberia'))).toBe(true)
    expect(themesFor(null)).toHaveLength(THEMES.length)
  })
})
