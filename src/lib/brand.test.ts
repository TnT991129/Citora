import { describe, expect, it } from 'vitest'
import { inkRgb, nightRgb, onColor } from './brand'

// Contraste con el blanco (WCAG) de un color 0-255
function contrast([r, g, b]: [number, number, number]): number {
  const L = [r, g, b].map((x) => {
    const c = x / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2] + 0.05)
}

describe('color del negocio para letra y botones', () => {
  it('oscurece un color claro hasta leerse con texto blanco (4,5:1)', () => {
    const teal: [number, number, number] = [13, 148, 136] // #0d9488, 3,7:1
    expect(contrast(teal)).toBeLessThan(4.5)
    expect(contrast(inkRgb(teal))).toBeGreaterThanOrEqual(4.5)
  })
  it('deja igual un color que ya se lee bien', () => {
    expect(inkRgb([82, 67, 229])).toEqual([82, 67, 229])
  })
  it('también con colores muy claros', () => {
    expect(contrast(inkRgb([250, 204, 21]))).toBeGreaterThanOrEqual(4.5)
  })
})

// Contraste entre dos colores 0-255
function between(a: [number, number, number], b: [number, number, number]): number {
  const lum = (c: [number, number, number]) => 1.05 / contrast(c) - 0.05
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}
const NIGHT: [number, number, number] = [11, 9, 8]

describe('color del negocio en el panel oscuro', () => {
  it('aclara un color oscuro hasta verse sobre el fondo del panel (4,5:1)', () => {
    for (const c of [[17, 24, 39], [30, 58, 138], [82, 67, 229], [127, 29, 29]] as [number, number, number][]) {
      expect(between(c, NIGHT)).toBeLessThan(4.5)
      expect(between(nightRgb(c), NIGHT)).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('deja igual el naranja de Citora', () => {
    expect(nightRgb([255, 107, 26])).toEqual([255, 107, 26])
  })
  it('la letra encima de cualquier color del panel se lee bien', () => {
    for (const c of [[255, 107, 26], [82, 67, 229], [17, 24, 39], [21, 128, 61], [250, 204, 21]] as [number, number, number][]) {
      const n = nightRgb(c)
      expect(between(n, onColor(n))).toBeGreaterThanOrEqual(4.5)
    }
  })
})
