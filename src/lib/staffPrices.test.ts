import { describe, expect, it } from 'vitest'
import type { ServiceOption } from './types'
import { discountOn, hasOwnPrice, pricesFor, rangePrices, totalRange, totalWith, withPrices, type WithFrom } from './staffPrices'

const corte = { id: 'corte', name: 'Corte', price: 20 }
const tinte = { id: 'tinte', name: 'Tinte', price: 50, options: [{ id: 'o1', name: 'Corto', price: 50 }, { id: 'o2', name: 'Largo', price: 80 }] }
const unas = { id: 'unas', name: 'Uñas', price: 10 }
const list: { id: string; name: string; price: number; options?: ServiceOption[] }[] = [corte, tinte, unas]
const ana = { id: 'ana', service_ids: ['corte', 'tinte'], prices: { corte: 30, 'tinte:o1': 40 } }
const leo = { id: 'leo', service_ids: ['corte', 'tinte'], prices: {} }
const eva = { id: 'eva', service_ids: ['unas'], prices: undefined }

describe('precio según el profesional', () => {
  it('usa los precios propios y deja el resto al normal', () => {
    const [c, t, u] = withPrices(list, ana.prices)
    expect(c.price).toBe(30)
    expect(t.options!.map((o) => o.price)).toEqual([40, 80])
    expect(t.price, 'desde el más barato').toBe(40)
    expect(u.price).toBe(10)
    expect(withPrices(list, undefined)).toBe(list)
  })
  it('sin persona elegida, desde el más barato y solo si varía', () => {
    const [c, t, u] = rangePrices(list, [ana, leo, eva])
    const opts = t.options as WithFrom<typeof tinte>['options']
    expect([c.price, c.price_from]).toEqual([20, true])
    expect(opts!.map((o) => [o.price, (o as { price_from?: boolean }).price_from])).toEqual([[40, true], [80, false]])
    expect([u.price, u.price_from]).toEqual([10, false])
    expect(rangePrices(list, [leo, eva]), 'nadie tiene precio propio').toBe(list)
  })
  it('con persona elegida, los suyos; lo que no hace, el de quien lo hace', () => {
    const [c, , u] = pricesFor(list, [ana, leo, { ...eva, prices: { unas: 12 } }], ana)
    expect(c.price).toBe(30)
    expect(c).not.toHaveProperty('price_from')
    expect(u.price).toBe(12)
  })
  it('suma el total de cada uno', () => {
    expect(totalWith(list, ['corte', 'tinte'], { tinte: ['o1'] }, ana)).toBe(70)
    expect(totalRange(list, ['corte', 'tinte'], { tinte: ['o1'] }, [ana, leo])).toEqual({ min: 70, max: 70 })
    expect(totalRange(list, ['corte'], {}, [ana, leo])).toEqual({ min: 20, max: 30 })
    expect(totalRange(list, ['corte'], {}, [])).toEqual({ min: 20, max: 20 })
  })
  it('sabe si tiene precio propio', () => {
    expect(hasOwnPrice(ana, ['tinte'])).toBe(true)
    expect(hasOwnPrice(ana, ['unas'])).toBe(false)
    expect(hasOwnPrice(eva, ['unas'])).toBe(false)
  })
  it('aplica el cupón al precio de la persona', () => {
    expect(discountOn(30, { percent: 10 })).toBe(3)
    expect(discountOn(9.99, { percent: 15 })).toBe(1.5)
    expect(discountOn(30, { amount: 50 })).toBe(30)
  })
})
