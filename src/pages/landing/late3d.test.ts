import { describe, expect, it } from 'vitest'
import { canRun3D } from './late3d'

describe('canRun3D', () => {
  const slow = { connection: { effectiveType: '3g' }, deviceMemory: 2 } as unknown as Navigator
  it('en el ordenador se enciende aunque la red parezca lenta', () => expect(canRun3D(slow, true)).toBe(true))
  it('en un teléfono sencillo o con datos lentos, no', () => expect(canRun3D(slow, false)).toBe(false))
  it('en un teléfono normal, sí', () => expect(canRun3D({ connection: { effectiveType: '4g' }, deviceMemory: 8 } as unknown as Navigator, false)).toBe(true))
})
