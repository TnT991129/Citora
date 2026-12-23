import { describe, expect, it } from 'vitest'
import { loyaltyCard } from './loyalty'

describe('tarjeta de fidelidad', () => {
  it('reparte los sellos en premios y tarjeta en curso', () => {
    expect(loyaltyCard(0, 5)).toEqual({ rewards: 0, stamps: 0, left: 5, every: 5 })
    expect(loyaltyCard(4, 5)).toEqual({ rewards: 0, stamps: 4, left: 1, every: 5 })
    expect(loyaltyCard(5, 5)).toEqual({ rewards: 1, stamps: 0, left: 5, every: 5 })
    expect(loyaltyCard(12, 5)).toEqual({ rewards: 2, stamps: 2, left: 3, every: 5 })
  })
  it('si debe sellos, la tarjeta sale vacía y le faltan los que debe', () => {
    expect(loyaltyCard(-2, 5)).toEqual({ rewards: 0, stamps: 0, left: 7, every: 5 })
  })
})
