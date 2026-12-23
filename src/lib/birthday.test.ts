import { describe, expect, it } from 'vitest'
import { birthdayMessage, birthdayText, daysToBirthday, toBirthday } from './birthday'

describe('cumpleaños', () => {
  it('guarda día y mes, y rechaza los que no existen', () => {
    expect(toBirthday(4, 9)).toBe('04-09')
    expect(toBirthday(2, 29)).toBe('02-29')
    expect(toBirthday(2, 30)).toBeNull()
    expect(toBirthday(4, 31)).toBeNull()
    expect(toBirthday(0, 3)).toBeNull()
    expect(birthdayText('04-09')).toBe('9 de abril')
  })
  it('cuenta los días que faltan, también al pasar de año', () => {
    expect(daysToBirthday('12-23', '2026-12-23')).toBe(0)
    expect(daysToBirthday('12-25', '2026-12-23')).toBe(2)
    expect(daysToBirthday('01-02', '2026-12-23')).toBe(10)
    expect(daysToBirthday('12-22', '2026-12-23')).toBe(364)
  })
  it('el 29 de febrero, el 28 los años que no lo tienen', () => {
    expect(daysToBirthday('02-29', '2027-02-28')).toBe(0)
    expect(daysToBirthday('02-29', '2028-02-28')).toBe(1)
  })
  it('felicita con o sin cupón', () => {
    expect(birthdayMessage('Ana Pérez', 'Leo', 'u')).toContain('Ana!')
    expect(birthdayMessage('Ana', 'Leo', 'u', { code: 'CUMPLE', what: '10%' })).toContain('CUMPLE')
  })
})
