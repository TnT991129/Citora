import { describe, expect, it } from 'vitest'
import { defaultReminder, fillReminder, unknownFields } from './reminderText'

const d = { nombre: 'Ana', negocio: 'Leo', dia: 'lunes 4', hora: '4:00 p. m.', servicios: 'Corte', direccion: '', enlace: 'https://x.y/z' }

describe('texto propio del recordatorio', () => {
  it('rellena los huecos, también en inglés, con tilde o en mayúsculas', () => {
    expect(fillReminder('Hola {nombre}: {Día}, {time} ({servicios})', d)).toBe('Hola Ana: lunes 4, 4:00 p. m. (Corte)')
  })
  it('sin dirección, su línea desaparece y las demás se quedan', () => {
    expect(fillReminder('Hola {nombre}\n📍 {direccion}\n\nNos vemos', d)).toBe('Hola Ana\n\nNos vemos')
    expect(fillReminder('Estamos en {direccion}', d)).toBe('Estamos en')
  })
  it('no deja dos puntos seguidos tras la hora', () => {
    expect(fillReminder('A las {hora}. Ven', d)).toBe('A las 4:00 p. m. Ven')
    expect(fillReminder('A las {hora}...', d)).toBe('A las 4:00 p. m....')
  })
  it('lo que no conoce lo deja y lo señala', () => {
    expect(fillReminder('Hola {nombe}', d)).toBe('Hola {nombe}')
    expect(unknownFields('Hola {nombe} {hora} {nombe}')).toEqual(['{nombe}'])
  })
  it('un dato del cliente con llaves no se vuelve a rellenar', () => {
    expect(fillReminder('{nombre}', { ...d, nombre: '{enlace}' })).toBe('{enlace}')
  })
  it('el texto de partida se rellena entero', () => {
    expect(unknownFields(defaultReminder())).toEqual([])
    expect(fillReminder(defaultReminder(), { ...d, direccion: 'Calle 8' })).not.toMatch(/[{}]/)
  })
})
