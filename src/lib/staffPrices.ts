// Precio distinto según el profesional. El precio de verdad lo pone la base de datos
// (_chosen_services con p_staff); esto lo muestra igual mientras se elige.
import { applyOptions, type OptionChoice } from './serviceOptions'
import { staffDoes } from './staff'
import type { ServiceOption } from './types'

/** Precios propios de una persona: {"<servicio>": 25, "<servicio>:<opción>": 30}. Lo que no está, al precio normal */
export type PersonPrices = Record<string, number>

type Priced = { id: string; name: string; price: number; is_extra?: boolean; options?: ServiceOption[] | null; multi_options?: boolean }
type Person = { id: string; service_ids: string[]; all_services?: boolean; prices?: PersonPrices | null }

/** Servicio con el precio de quien lo hace. price_from: varía según la persona (es el más barato) */
export type WithFrom<T> = T & { price_from?: boolean; options?: (ServiceOption & { price_from?: boolean })[] | null }

export const priceKey = (serviceId: string, optionId = ''): string => (optionId ? `${serviceId}:${optionId}` : serviceId)

/** Los servicios con los precios de una persona */
export function withPrices<T extends Priced>(services: T[], prices: PersonPrices | null | undefined): T[] {
  if (!prices || Object.keys(prices).length === 0) return services
  return services.map((s) => {
    if (s.options?.length) {
      const options = s.options.map((o) => ({ ...o, price: Number(prices[priceKey(s.id, o.id)] ?? o.price) }))
      return { ...s, options, price: Math.min(...options.map((o) => o.price)) }
    }
    return { ...s, price: Number(prices[s.id] ?? s.price) }
  })
}

const vary = (n: number[]) => Math.min(...n) !== Math.max(...n)

/** Los servicios con el precio más barato de entre quienes los hacen, marcando los que varían */
export function rangePrices<T extends Priced>(services: T[], team: Person[]): WithFrom<T>[] {
  if (!team.some((p) => p.prices && Object.keys(p.prices).length > 0)) return services as WithFrom<T>[]
  return services.map((s) => {
    const doers = team.filter((p) => staffDoes(p, [s.id]))
    if (doers.length === 0) return s as WithFrom<T>
    const each = doers.map((p) => withPrices([s], p.prices)[0])
    const options = s.options?.map((o, i) => {
      const all = each.map((e) => Number(e.options![i].price))
      return { ...o, price: Math.min(...all), price_from: vary(all) }
    })
    const all = each.map((e) => Number(e.price))
    return { ...s, price: Math.min(...all), price_from: vary(all), ...(options ? { options } : {}) }
  })
}

/** Los precios que ve el cliente: los de la persona elegida o, sin elegir, desde el más barato */
export function pricesFor<T extends Priced>(services: T[], team: Person[], person?: Person | null): WithFrom<T>[] {
  const ranged = rangePrices(services, team)
  if (!person) return ranged
  const own = withPrices(services, person.prices)
  // Lo que no hace esta persona se enseña con el precio de quien lo hace
  return services.map((s, i) => {
    const hasOwn = Object.keys(person.prices || {}).some((k) => k === s.id || k.startsWith(`${s.id}:`))
    return hasOwn || staffDoes(person, [s.id]) ? own[i] : ranged[i]
  })
}

/** Total de lo elegido con esta persona */
export function totalWith<T extends Priced>(services: T[], selected: string[], choice: OptionChoice, person?: Pick<Person, 'prices'> | null): number {
  return applyOptions(withPrices(services.filter((s) => selected.includes(s.id)), person?.prices), choice).reduce((a, s) => a + Number(s.price), 0)
}

/** Total más barato y más caro entre varias personas (sin nadie, el precio normal) */
export function totalRange<T extends Priced>(services: T[], selected: string[], choice: OptionChoice, people: Pick<Person, 'prices'>[]): { min: number; max: number } {
  const all = people.length ? people.map((p) => totalWith(services, selected, choice, p)) : [totalWith(services, selected, choice)]
  return { min: Math.min(...all), max: Math.max(...all) }
}

/** ¿Tiene precio propio en alguno de estos servicios? (como edit_booking al cambiar de profesional) */
export function hasOwnPrice(person: Pick<Person, 'prices'> | null | undefined, serviceIds: string[]): boolean {
  return Object.keys(person?.prices || {}).some((k) => serviceIds.includes(k.split(':')[0]))
}

/** Un cupón aplicado a un total (igual que _discount_for en la base de datos) */
export function discountOn(total: number, c: { percent?: number | null; amount?: number | null }): number {
  const d = c.amount != null ? Number(c.amount) : Math.round(total * Number(c.percent || 0)) / 100
  return Math.min(total, d)
}
