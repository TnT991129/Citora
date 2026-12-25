import { describe, expect, it, vi } from 'vitest'
import { buildMessage } from './appointments'
import { googleReviewUrl } from './googleReview'
import type { Appointment, Business } from './types'

// Aquí no se usa la base de datos, y su cliente no arranca en Node 20 (el de GitHub)
vi.mock('./supabase', () => ({ supabase: {} }))
vi.stubGlobal('window', { location: { origin: 'https://citora-app.com' } })

describe('reseñas en Google', () => {
  it('acepta los enlaces de Google Maps', () => {
    for (const u of ['https://maps.app.goo.gl/AbC1', 'https://goo.gl/maps/x', 'https://g.page/r/x/review', 'https://www.google.com/maps/place/Leo', 'https://www.google.com.uy/maps/place/Leo', 'https://maps.google.es/?cid=1', 'https://search.google.com/local/writereview?placeid=x']) {
      expect(googleReviewUrl({ maps_url: u }), u).toBe(u)
    }
  })
  it('descarta los demás', () => {
    for (const u of ['', 'maps', 'https://waze.com/ul', 'https://goo.gl/otra', 'http://www.google.com/maps', 'https://google.com.malo.net/maps', 'https://migoogle.com/']) expect(googleReviewUrl({ maps_url: u }), u).toBeNull()
    expect(googleReviewUrl(null)).toBeNull()
  })
  it('el mensaje de gracias lo lleva solo si hay enlace', () => {
    const a = { token: 't', customer_name: 'Ana Ruiz', starts_at: '2026-12-20T15:00:00Z', total: 10 } as Appointment
    const b = { name: 'Leo', slug: 'leo', timezone: 'UTC', currency: 'USD', appearance: { maps_url: 'https://maps.app.goo.gl/AbC1' } } as Business
    expect(buildMessage('gracias', a, b)).toContain('Google, nos ayudas mucho: https://maps.app.goo.gl/AbC1')
    expect(buildMessage('gracias', a, { ...b, appearance: {} })).not.toContain('Google')
  })
})
