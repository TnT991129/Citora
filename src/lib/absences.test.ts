import { describe, expect, it } from 'vitest'
import { awayAt, awayRange, type Absence } from './absences'

const abs = (x: Partial<Absence>): Absence => ({ id: 'a', staff_id: 's1', first_day: '2026-10-05', last_day: '2026-10-05', start_time: null, end_time: null, reason: null, by_staff: false, ...x })

describe('ausencias', () => {
  it('días enteros, con el primero y el último incluidos', () => {
    const a = abs({ last_day: '2026-10-07' })
    expect(awayRange(a, '2026-10-04')).toBeNull()
    expect(awayRange(a, '2026-10-05')).toEqual({ start: 0, end: 1440 })
    expect(awayRange(a, '2026-10-07')).toEqual({ start: 0, end: 1440 })
    expect(awayRange(a, '2026-10-08')).toBeNull()
  })
  it('una cita que acaba justo cuando se va no se pisa; una más larga, sí', () => {
    const list = [abs({ start_time: '15:00:00' })]
    expect(awayAt(list, 's1', '2026-10-05', '14:30', 30)).toBeUndefined()
    expect(awayAt(list, 's1', '2026-10-05', '14:30', 45)).toBeDefined()
    expect(awayAt(list, 's1', '2026-10-05', '20:00', 30)).toBeDefined()
  })
  it('al volver ya se puede, y no afecta a otra persona ni al dueño', () => {
    const list = [abs({ start_time: '13:00', end_time: '15:00' })]
    expect(awayAt(list, 's1', '2026-10-05', '15:00', 30)).toBeUndefined()
    expect(awayAt(list, 's2', '2026-10-05', '13:30', 30)).toBeUndefined()
    expect(awayAt(list, null, '2026-10-05', '13:30', 30)).toBeUndefined()
    expect(awayAt([abs({ staff_id: null })], null, '2026-10-05', '13:30', 30)).toBeDefined()
  })
})
