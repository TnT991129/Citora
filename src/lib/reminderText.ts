// Texto propio del recordatorio de WhatsApp (businesses.reminder_text). El dueño lo escribe con huecos
// ({nombre}, {hora}…) que se rellenan con los datos de cada cita. Los avisos automáticos (notificación
// y correo) no lo usan.
import { t } from './i18n'

export type ReminderField = 'nombre' | 'negocio' | 'dia' | 'hora' | 'servicios' | 'direccion' | 'enlace'
export type ReminderData = Record<ReminderField, string>

export const REMINDER_MAX = 600

/** Cómo se llama cada hueco en el botón */
export const REMINDER_FIELDS: { key: ReminderField; label: string }[] = [
  { key: 'nombre', label: t('Nombre del cliente') },
  { key: 'dia', label: t('Día') },
  { key: 'hora', label: t('Hora') },
  { key: 'servicios', label: t('Servicios') },
  { key: 'negocio', label: t('Tu negocio') },
  { key: 'direccion', label: t('Dirección') },
  { key: 'enlace', label: t('Enlace de la cita') },
]

// También se entienden en inglés y con tilde, por si los escribe a mano
const ALIAS: Record<string, ReminderField> = {
  nombre: 'nombre', name: 'nombre', cliente: 'nombre', client: 'nombre',
  negocio: 'negocio', business: 'negocio',
  dia: 'dia', day: 'dia', fecha: 'dia', date: 'dia',
  hora: 'hora', time: 'hora',
  servicios: 'servicios', servicio: 'servicios', services: 'servicios', service: 'servicios',
  direccion: 'direccion', address: 'direccion',
  enlace: 'enlace', link: 'enlace',
}

const field = (word: string): ReminderField | undefined => ALIAS[word.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()]

/** Rellena los huecos. Una línea que se queda sin nada (la dirección, si no la hay) desaparece */
export function fillReminder(text: string, d: ReminderData): string {
  return text
    .split('\n')
    .map((line) => {
      let empty = false
      const out = line.replace(/\{([^{}\n]{1,20})\}/g, (all, w: string, at: number) => {
        const f = field(w)
        if (!f) return all
        if (!d[f]) empty = true
        // «a las {hora}.» con «4:00 p.m.»: un solo punto
        const next = line.slice(at + all.length)
        return d[f].endsWith('.') && /^\.(?!\.)/.test(next) ? d[f].slice(0, -1) : d[f]
      })
      return empty && !/[\p{L}\p{N}]/u.test(out) ? null : out
    })
    .filter((l) => l !== null)
    .join('\n')
    .trim()
}

/** Huecos mal escritos: saldrían tal cual en el mensaje */
export function unknownFields(text: string): string[] {
  return [...new Set([...text.matchAll(/\{([^{}\n]*)\}/g)].filter((m) => !field(m[1])).map((m) => m[0]))]
}

/** El texto de Citora, para empezar a cambiarlo */
export function defaultReminder(): string {
  const v = Object.fromEntries((['nombre', 'negocio', 'dia', 'hora', 'direccion', 'enlace'] as const).map((k) => [k, `{${k}}`]))
  return t('Hola {first}, te recuerdo tu cita en {name} el {day} a las {time}.{v}\n\nSi no puedes venir, avísame o cámbiala aquí: {link}', {
    first: v.nombre, name: v.negocio, day: v.dia, time: v.hora, v: `\n📍 ${v.direccion}`, link: v.enlace,
  })
}
