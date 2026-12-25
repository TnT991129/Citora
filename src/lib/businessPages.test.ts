import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: script de compilación en JavaScript, sin tipos
import { businessHtml, businessPaths, cleanList } from '../../scripts/business-pages.mjs'

const template = readFileSync(join(__dirname, '../../index.html'), 'utf8')
const base = {
  name: 'Barbería Leo', slug: 'barberia-leo', market: 'int', business_type: 'barberia', whatsapp: '15550001111', address: 'Calle Secreta 1',
  description: 'Cortes clásicos', logo_url: 'https://x.co/logo.png', cover_url: null, appearance: {},
  services: [{ name: 'Corte' }, { name: 'Barba' }, { name: 'Lavado', is_extra: true }],
}

describe('página de cada negocio para buscadores y vistas previas', () => {
  it('lleva el nombre, la foto y la dirección buena del negocio', () => {
    const h = businessHtml(template, base, { index: true })
    expect(h).toContain('<title>Barbería Leo · Reserva tu cita</title>')
    expect(h).toContain('property="og:image" content="https://x.co/logo.png"')
    expect(h).not.toContain('og:image:width')
    expect(h).toContain('rel="canonical" href="https://citora-app.com/barberia-leo/client"')
    expect(h).toContain('Cortes clásicos. Corte, Barba.')
    expect(h).toContain('/src/main.tsx')
    expect(h).not.toContain('noindex')
  })
  it('no publica el teléfono ni la dirección, y en prueba no se indexa', () => {
    const h = businessHtml(template, base)
    expect(h).not.toContain('15550001111')
    expect(h).not.toContain('Calle Secreta')
    expect(h).toContain('noindex')
  })
  it('no deja colar HTML ni interpreta los "$" de un nombre', () => {
    const h = businessHtml(template, { ...base, name: 'A</script><img src=x> $& $1', cover_url: 'javascript:alert(1)' })
    expect(h).not.toContain('<img')
    expect(h).not.toContain('javascript:')
    expect(h).toContain('$&amp; $1 · Reserva tu cita</title>')
  })
  it('Cuba: en /cu/ y en la dirección de antes, y siempre en español', () => {
    const b = { ...base, market: 'cu' }
    expect(businessPaths(b)).toEqual(['/cu/barberia-leo/client', '/barberia-leo/client'])
    expect(businessHtml(template, b, { lang: 'en' })).toContain('Reserva tu cita')
    expect(businessHtml(template, base, { lang: 'en' })).toContain('<html lang="en"')
  })
  it('descarta direcciones raras y las que son de Citora', () => {
    expect(cleanList([{ slug: 'ok-1' }, { slug: '../x' }, { slug: 'int' }, null], ['int'])).toEqual([{ slug: 'ok-1' }])
    expect(cleanList(null)).toEqual([])
  })
})
