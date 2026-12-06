import { describe, expect, it } from 'vitest'
import { approx, currencyForPlace } from './fx'

describe('moneda del visitante', () => {
  it('sale de la zona horaria', () => {
    expect(currencyForPlace('America/Mexico_City')).toBe('MXN')
    expect(currencyForPlace('America/Argentina/Buenos_Aires')).toBe('ARS')
    expect(currencyForPlace('Europe/Madrid')).toBe('EUR')
    expect(currencyForPlace('Europe/London')).toBe('GBP')
  })
  it('en Estados Unidos (u otra zona sin cambio) no se enseña nada, aunque el idioma sea de otro país', () => {
    expect(currencyForPlace('America/New_York', ['es-MX'])).toBeNull()
    expect(currencyForPlace('Asia/Tokyo', ['es-CO'])).toBeNull()
  })
  it('sin zona horaria, usa la región del idioma', () => {
    expect(currencyForPlace('', ['es-CO', 'es'])).toBe('COP')
    expect(currencyForPlace(null, ['es'])).toBeNull()
  })
})

describe('precio aproximado', () => {
  const fx = { MXN: 18.9, EUR: 0.92, ARS: 1050, COP: 4100 }
  it('redondea como lo diría una persona', () => {
    expect(approx(12.99, 'MXN', fx)).toBe('245 MXN')
    expect(approx(12.99, 'EUR', fx)).toBe('12 €')
    expect(approx(12.99, 'ARS', fx)).toBe('13.600 ARS')
    expect(approx(7.99, 'COP', fx)).toBe('32.800 COP')
  })
  it('nada si es USD, si falta el cambio o si no hay precio', () => {
    expect(approx(12.99, 'USD', fx)).toBeNull()
    expect(approx(12.99, 'CLP', fx)).toBeNull()
    expect(approx(12.99, null, fx)).toBeNull()
    expect(approx(0, 'MXN', fx)).toBeNull()
    expect(approx(12.99, 'MXN', undefined)).toBeNull()
  })
})
