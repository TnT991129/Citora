// Cumpleaños de los clientes: día y mes, sin el año ("MM-DD"). Ver _birthdays en schema.sql.
import { IS_EN, t } from './i18n'
import { addDays, MONTHS } from './format'

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export const daysInMonth = (month: number): number => DAYS[month - 1] || 31

/** (4, 9) → "04-09"; null si falta algo o ese día no existe */
export function toBirthday(month: number, day: number): string | null {
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= daysInMonth(month))) return null
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** "04-09" → "9 de abril" */
export function birthdayText(b: string): string {
  const [m, d] = b.split('-').map(Number)
  return IS_EN ? `${MONTHS[m - 1]} ${d}` : `${d} de ${MONTHS[m - 1].toLowerCase()}`
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** Días que faltan (0 = hoy). El 29 de febrero se celebra el 28 los años que no lo tienen */
export function daysToBirthday(b: string, today: string): number {
  const year = Number(today.slice(0, 4))
  for (const y of [year, year + 1]) {
    const key = `${y}-${b === '02-29' && !isLeap(y) ? '02-28' : b}`
    if (key >= today) return Math.round((Date.parse(key) - Date.parse(today)) / 86400000)
  }
  return Math.round((Date.parse(addDays(today, 365)) - Date.parse(today)) / 86400000)
}

/** El mensaje de felicitación, con un cupón si lo hay */
export function birthdayMessage(customer: string, business: string, url: string, coupon?: { code: string; what: string } | null): string {
  const first = customer.trim().split(/\s+/)[0] || ''
  return coupon
    ? t('¡Feliz cumpleaños, {first}! 🎂 De parte de {business}, un regalo para ti: {what} con el código {code}. Reserva aquí: {url}', { first, business, what: coupon.what, code: coupon.code, url })
    : t('¡Feliz cumpleaños, {first}! 🎂 Te deseamos un día estupendo de parte de {business}. Cuando quieras darte un capricho, reserva aquí: {url}', { first, business, url })
}
