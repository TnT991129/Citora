import { describe, expect, it } from 'vitest'
import { inkRgb } from './brand'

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
