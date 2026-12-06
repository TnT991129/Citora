// Precio aproximado en la moneda del visitante (versión internacional). Citora cobra siempre en USD;
// esto solo orienta: «12,99 USD · unos 245 MXN». Los cambios salen de la base de datos (fx_rates, que
// se actualiza sola una vez al día) junto con los precios.
//
// El país se deduce del propio teléfono, sin preguntar nada ni mirar la IP:
// 1. la zona horaria (casi nadie la cambia). Si es una que no está aquí (Estados Unidos, por ejemplo),
//    no se enseña ningún cambio: un mexicano que vive en Miami paga en dólares.
// 2. solo si el teléfono no dice su zona horaria, la región del idioma («es-MX»).
import { money } from './format'

const ZONES: [RegExp, string][] = [
  [/^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana)$/, 'MXN'],
  [/^America\/Bogota$/, 'COP'],
  [/^America\/(Argentina\/.+|Buenos_Aires|Cordoba|Mendoza|Catamarca|Jujuy)$/, 'ARS'],
  [/^(America\/(Santiago|Punta_Arenas)|Pacific\/Easter)$/, 'CLP'],
  [/^America\/Lima$/, 'PEN'],
  [/^America\/Montevideo$/, 'UYU'],
  [/^America\/Santo_Domingo$/, 'DOP'],
  [/^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Noronha|Santarem|Eirunepe)$/, 'BRL'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Glace_Bay|Goose_Bay|Whitehorse|Dawson|Dawson_Creek|Fort_Nelson|Iqaluit|Rankin_Inlet|Resolute|Cambridge_Bay|Inuvik|Swift_Current|Atikokan|Creston|Blanc-Sablon)$/, 'CAD'],
  [/^Europe\/(London|Belfast|Guernsey|Jersey|Isle_of_Man)$/, 'GBP'],
  [/^(Europe\/(Madrid|Paris|Berlin|Rome|Lisbon|Amsterdam|Brussels|Vienna|Dublin|Athens|Helsinki|Luxembourg|Monaco|Malta|Bratislava|Ljubljana|Tallinn|Riga|Vilnius|Zagreb|Nicosia|Andorra|San_Marino|Vatican|Busingen)|Atlantic\/(Canary|Madeira|Azores)|Africa\/Ceuta)$/, 'EUR'],
]

const REGIONS: Record<string, string> = {
  MX: 'MXN', CO: 'COP', AR: 'ARS', CL: 'CLP', PE: 'PEN', UY: 'UYU', DO: 'DOP', BR: 'BRL', CA: 'CAD', GB: 'GBP',
  ES: 'EUR', FR: 'EUR', DE: 'EUR', IT: 'EUR', PT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', LU: 'EUR',
}

/** Moneda del país desde el que se mira, o null si no se sabe (o si es Estados Unidos u otro país sin cambio) */
export function currencyForPlace(timeZone: string | null | undefined, languages: readonly string[] = []): string | null {
  if (timeZone) {
    for (const [re, cur] of ZONES) if (re.test(timeZone)) return cur
    return null
  }
  for (const l of languages) {
    const region = l.split('-')[1]?.toUpperCase()
    if (region && REGIONS[region]) return REGIONS[region]
  }
  return null
}

export function visitorCurrency(): string | null {
  if (typeof window === 'undefined') return null
  let tz = ''
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    tz = ''
  }
  return currencyForPlace(tz, navigator.languages?.length ? navigator.languages : [navigator.language])
}

/** El precio en USD pasado a otra moneda y redondeado como lo diría una persona («245 MXN», «12 €»).
    null si no hace falta (USD) o si no hay cambio de esa moneda. */
export function approx(usd: number, currency: string | null | undefined, fx: Record<string, number> | null | undefined): string | null {
  if (!currency || currency === 'USD' || !fx) return null
  const rate = Number(fx[currency])
  if (!(rate > 0) || !(usd > 0)) return null
  const v = usd * rate
  const step = v < 100 ? 1 : v < 10000 ? 5 : 100
  return money(Math.max(step, Math.round(v / step) * step), currency, true)
}
