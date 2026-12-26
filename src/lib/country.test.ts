import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectionInCuba, isCubaTimezone, knownCuba, parseTrace, rememberCuba, stayInternational, wantsInternational } from './country'

function memory() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

describe('saber si está en Cuba', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memory())
    vi.stubGlobal('sessionStorage', memory())
  })
  afterEach(() => vi.unstubAllGlobals())
  const answer = (text: string, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, text: async () => text })))

  it('lee la zona horaria y el país de la conexión', () => {
    expect(isCubaTimezone('America/Havana')).toBe(true)
    expect(isCubaTimezone('America/New_York')).toBe(false)
    expect(parseTrace('ts=1\nloc=CU\ntls=x')).toBe('CU')
    expect(parseTrace('uag=loc=CU\nloc=US')).toBe('US')
    expect(parseTrace('<html>')).toBeNull()
  })

  it('recuerda Cuba unos días y luego lo vuelve a mirar', async () => {
    answer('loc=CU')
    expect(knownCuba()).toBe(false)
    expect(await connectionInCuba('https://x')).toBe(true)
    expect(knownCuba()).toBe(true)
    expect(knownCuba(Date.now() + 8 * 24 * 3600 * 1000)).toBe(false)
  })

  it('en otro país o sin respuesta, nada', async () => {
    answer('loc=UY')
    expect(await connectionInCuba('https://x')).toBe(false)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('sin red') }))
    expect(await connectionInCuba('https://x')).toBe(false)
    expect(knownCuba()).toBe(false)
  })

  it('?int vale para esa pestaña y olvida Cuba; el recuerdo de antes ya no cuenta', () => {
    localStorage.setItem('citora:internacional', '1')
    expect(wantsInternational()).toBe(false)
    rememberCuba()
    stayInternational()
    expect(wantsInternational()).toBe(true)
    expect(knownCuba()).toBe(false)
    rememberCuba(180)
    expect(wantsInternational()).toBe(false)
  })

  it('sin almacenamiento no falla', () => {
    vi.stubGlobal('localStorage', undefined)
    vi.stubGlobal('sessionStorage', undefined)
    rememberCuba()
    stayInternational()
    expect(knownCuba()).toBe(false)
    expect(wantsInternational()).toBe(false)
  })
})
