import { describe, expect, it } from 'vitest'
import { isUnmarked } from './appointments'

describe('isUnmarked: citas pasadas que el dueño no ha marcado', () => {
  const now = Date.parse('2026-12-07T15:00:00Z')
  const ended = '2026-12-07T14:00:00Z'
  const later = '2026-12-07T16:00:00Z'

  it('pendiente o confirmada que ya terminó: hay que preguntar si vino', () => {
    expect(isUnmarked({ status: 'confirmada', ends_at: ended }, now)).toBe(true)
    expect(isUnmarked({ status: 'pendiente', ends_at: ended }, now)).toBe(true)
  })

  it('la que aún no termina no se pregunta', () => {
    expect(isUnmarked({ status: 'confirmada', ends_at: later }, now)).toBe(false)
  })

  it('las ya marcadas o canceladas no se preguntan', () => {
    for (const status of ['completada', 'no_asistio', 'cancelada'] as const) {
      expect(isUnmarked({ status, ends_at: ended }, now)).toBe(false)
    }
  })
})
